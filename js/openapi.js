// Bộ sườn OpenAPI 3.1 được suy ra từ chính các API đề xuất trong catalog.
// Đây là contract phục vụ phát triển, không phải danh sách API đã được triển khai trên domain demo.
const OPENAPI_ENDPOINTS = [];

function openApiSchemaOf(value) {
  if (value === null || value === undefined) return { nullable: true };
  if (Array.isArray(value)) return { type: 'array', items: value.length ? openApiSchemaOf(value[0]) : {} };
  if (typeof value === 'number') return { type: 'number', ...(Number.isInteger(value) ? { format: 'int64' } : {}) };
  if (typeof value === 'boolean') return { type: 'boolean' };
  if (typeof value === 'object') return { type: 'object', properties: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, openApiSchemaOf(v)])), additionalProperties: true };
  return { type: 'string' };
}

function openApiErrorStatus(code) {
  if (/ROLE_NOT_ALLOWED|FORBIDDEN|USER_LOCKED|WAREHOUSE_NOT_ASSIGNED|PERMISSION/.test(code)) return 403;
  if (/NOT_FOUND|UNKNOWN/.test(code)) return 404;
  if (/CONFLICT|RECORD_LOCKED|BILL_LOCKED|DUPLICATE|EXISTS|SOD_|ALREADY|NOT_PENDING|NOT_RECEIVABLE|NOT_PACKED|NOT_SENT|NOT_CONFIRMED|NOT_DISPUTED|NOT_STORE|NOT_CANCELLABLE/.test(code)) return 409;
  return 422;
}

function openApiParamName(previous) {
  return ({
    asns: 'asnCode', 'purchase-orders': 'poNo', 'outbound-orders': 'orderNo', 'delivery-trips': 'tripNo',
    bills: 'billNo', contracts: 'contractNo', leftovers: 'contractNo', 'cycle-counts': 'countCode', lines: 'lineId',
    returns: 'returnCode', transfers: 'transferCode', exceptions: 'exceptionNo', items: 'sku', locations: 'locationCode',
    users: 'userId', delegations: 'delegationCode', logs: 'logCode', suppliers: 'supplierCode', partners: 'supplierCode'
  })[previous] || 'code';
}

function openApiPath(path) {
  const parameters = [];
  const normalized = path.split('/').map((part, i, parts) => {
    if (/^\{[^}]+\}$/.test(part)) {
      const name = part.slice(1, -1);
      parameters.push({ name, in: 'path', required: true, schema: { type: 'string' } });
      return part;
    }
    // Các ví dụ như /bills/BP-2612-004 phải trở thành /bills/{billNo}, không khóa contract vào một mã mẫu.
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)+$/.test(part)) return part;
    const name = openApiParamName(parts[i - 1]);
    parameters.push({ name, in: 'path', required: true, schema: { type: 'string' }, example: part });
    return `{${name}}`;
  }).join('/');
  return { normalized, parameters };
}

function openApiAddExample(content, name, value) {
  if (!content) return;
  if (Object.prototype.hasOwnProperty.call(content, 'example')) {
    content.examples = { initial: { value: content.example } };
    delete content.example;
  }
  (content.examples ||= {})[name] = { value };
}

function openApiMergeOperation(existing, incoming, screen) {
  const variant = `${screen.id.toLowerCase()}_${incoming.operationId}`;
  existing['x-variant-screens'] = [...new Set([...(existing['x-variant-screens'] || [existing['x-source-screen']]), screen.id])];
  existing['x-variant-operation-ids'] = [...(existing['x-variant-operation-ids'] || [existing.operationId]), incoming.operationId];
  existing['x-business-error-codes'] = [...new Set([...(existing['x-business-error-codes'] || []), ...(incoming['x-business-error-codes'] || [])])];
  openApiAddExample(existing.requestBody?.content['application/json'], variant, requestValue(incoming));
  const existingSuccess = Object.values(existing.responses).find(r => r.content && !r.content['application/json'].schema?.$ref), incomingSuccess = Object.values(incoming.responses).find(r => r.content && !r.content['application/json'].schema?.$ref);
  openApiAddExample(existingSuccess?.content['application/json'], variant, responseValue(incoming));
  for (const [status, response] of Object.entries(incoming.responses)) {
    if (response.content?.['application/json']?.schema?.$ref !== '#/components/schemas/ErrorResponse') continue;
    if (!existing.responses[status]) { existing.responses[status] = response; continue; }
    const target = existing.responses[status].content['application/json'];
    target.examples = { ...(target.examples || {}), ...(response.content['application/json'].examples || {}) };
    existing.responses[status].description = `${existing.responses[status].description}; ${response.description}`;
  }
  existing.description += `\n\nBiến thể ${screen.id} được gộp vào cùng route, xem example ${variant}.`;
}
const requestValue = operation => operation.requestBody?.content['application/json']?.example;
const responseValue = operation => Object.values(operation.responses).find(r => r.content && !r.content['application/json'].schema?.$ref)?.content['application/json']?.example;

function buildOpenapi() {
  OPENAPI_ENDPOINTS.length = 0;
  const paths = {}, webhooks = {}, usedIds = new Set();
  for (const screen of SCREENS) {
    const module = screen.id.split('-')[0];
    screen.api.forEach((api, index) => {
      const [method, rawPath, request, response, errorText] = api;
      const operationId = `${method === 'EVENT' ? 'event' : method.toLowerCase()}_${screen.id.toLowerCase().replace('-', '_')}_${index + 1}`;
      if (usedIds.has(operationId)) throw Error(`Trùng operationId: ${operationId}`);
      usedIds.add(operationId);
      const errors = (errorText || '').split(' ').filter(Boolean);
      const common = {
        summary: `${screen.id} · ${screen.name}`,
        description: `${screen.one}\n\nBộ sườn từ catalog concept; cần được backend xác nhận trước khi phát hành.`,
        operationId,
        tags: [module],
        'x-module': module,
        'x-source-screen': screen.id,
        'x-concept': true
      };
      if (method === 'EVENT') {
        webhooks[rawPath] = { post: {
          ...common,
          summary: `Sự kiện ${rawPath} · ${screen.name}`,
          requestBody: { required: true, content: { 'application/json': { schema: openApiSchemaOf(request), example: request } } },
          responses: { 200: { description: 'Bên nhận đã tiếp nhận sự kiện.' } }
        } };
        OPENAPI_ENDPOINTS.push({ module, screen, method, path: rawPath, api, operationId });
        return;
      }
      const { normalized, parameters } = openApiPath(rawPath), upper = method.toUpperCase(), mutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(upper);
      if (mutation) parameters.push({ name: 'Idempotency-Key', in: 'header', required: true, description: 'Khóa do client tạo cho một lệnh ghi; replay phải trả nguyên status/body lần đầu.', schema: { type: 'string', minLength: 8, maxLength: 100 } });
      if (response && Array.isArray(response.items)) parameters.push(
        { name: 'limit', in: 'query', required: false, schema: { type: 'integer', minimum: 1, maximum: 200, default: 50 } },
        { name: 'cursor', in: 'query', required: false, schema: { type: 'string' } }
      );
      const success = upper === 'POST' && /\/(asns|purchase-orders|outbound-orders|delivery-trips|returns|transfers|cycle-counts|items|partners|locations)$/.test(normalized) ? 201 : 200;
      const operation = {
        ...common,
        parameters,
        ...(request !== null && request !== undefined ? { requestBody: { required: true, content: { 'application/json': { schema: openApiSchemaOf(request), example: request } } } } : {}),
        responses: {
          [success]: {
            description: success === 201 ? 'Đã tạo bản ghi theo contract mẫu.' : 'Kết quả theo contract mẫu.',
            ...(mutation ? { headers: { 'Idempotency-Replayed': { description: 'true khi response được trả lại từ idempotency record.', schema: { type: 'boolean' } } } } : {}),
            ...(response !== null && response !== undefined ? { content: { 'application/json': { schema: openApiSchemaOf(response), example: response } } } : {})
          }
        },
        ...(errors.length ? { 'x-business-error-codes': errors } : {})
      };
      const grouped = {};
      errors.forEach(code => {
        const status = openApiErrorStatus(code);
        (grouped[status] ||= []).push(code);
      });
      Object.entries(grouped).forEach(([status, codes]) => {
        operation.responses[status] = {
          description: `Lỗi nghiệp vụ: ${codes.join(', ')}`,
          content: { 'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            examples: Object.fromEntries(codes.map(code => [code, { value: { code, message: LABELS[code] || code } }]))
          } }
        };
      });
      const previous = paths[normalized]?.[method.toLowerCase()];
      if (previous) openApiMergeOperation(previous, operation, screen);
      else (paths[normalized] ||= {})[method.toLowerCase()] = operation;
      OPENAPI_ENDPOINTS.push({ module, screen, method: upper, path: normalized, api: [upper, normalized, request, response, errorText], operationId });
    });
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'NexoraWMS API — bộ sườn concept',
      version: '0.1.0-concept',
      description: 'Contract được tổng hợp từ catalog nghiệp vụ NexoraWMS. Dùng để review, tạo client/server stub và viết contract test. Không phải danh sách API đang chạy trên domain demo.'
    },
    servers: [{ url: 'http://localhost:8080', description: 'Backend phát triển cục bộ; thay khi có môi trường thật.' }],
    externalDocs: { description: 'Catalog nghiệp vụ và demo tương tác', url: 'https://demo-wms.mespdevlab.tech' },
    tags: MODULES.map(m => ({ name: m.id, description: `${m.name}: ${m.job}` })),
    security: [{ sessionCookie: [] }],
    paths,
    webhooks,
    components: {
      securitySchemes: { sessionCookie: { type: 'apiKey', in: 'cookie', name: 'nexora_session', description: 'Phiên đăng nhập do backend phát hành; actor, warehouse và owner không lấy từ client tự khai.' } },
      schemas: {
        ErrorResponse: {
          type: 'object', required: ['code', 'message'], additionalProperties: true,
          properties: { code: { type: 'string', description: 'Mã nghiệp vụ ổn định, không thay bằng HTTP status.' }, message: { type: 'string' }, details: { type: 'object', additionalProperties: true } }
        },
        Approval: {
          type: 'object', required: ['approval_id', 'status', 'approved_by', 'approved_at'],
          properties: { approval_id: { type: 'string', format: 'uuid' }, status: { type: 'string', enum: ['PENDING', 'APPROVED', 'REJECTED'] }, approved_by: { type: 'string' }, approved_at: { type: 'string', format: 'date-time' } }
        },
        SignatureFile: {
          type: 'object', required: ['file_id', 'status', 'signed_by', 'signed_at'],
          properties: { file_id: { type: 'string', format: 'uuid' }, status: { type: 'string', enum: ['UPLOADED', 'SIGNED', 'REVOKED'] }, signed_by: { type: 'string' }, signed_at: { type: 'string', format: 'date-time' } }
        },
        PageInfo: {
          type: 'object', properties: { next_cursor: { type: 'string', nullable: true }, has_next: { type: 'boolean' } }
        }
      }
    },
    'x-development-rules': [
      'Mọi mutation dùng Idempotency-Key theo actor, warehouse và endpoint; lưu request hash cùng nguyên status/body để replay.',
      'Danh sách trả items, next_cursor và has_next; thứ tự ổn định, limit mặc định 50.',
      'Actor, warehouse, owner, approval và chữ ký được xác nhận từ dữ liệu phía máy chủ, không tin dữ liệu tự khai.',
      'Chứng từ đã chốt đọc từ snapshot; không tính ngược từ phụ lục hoặc cài đặt mới.',
      'Response cần khai báo schema phân quyền dữ liệu tiền; thiếu schema thì fail-closed.'
    ]
  };
}

const OPENAPI = buildOpenapi();

const OPENAPI_VIEW = (() => {
  const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const section = (id, title, body, description = '') => `<section class="sec" id="${id}"><h2>${title}</h2>${description ? `<p class="lead">${description}</p>` : ''}${body}</section>`;
  function page() {
    const http = OPENAPI_ENDPOINTS.filter(x => x.method !== 'EVENT'), events = OPENAPI_ENDPOINTS.filter(x => x.method === 'EVENT'), operationCount = Object.values(OPENAPI.paths).reduce((n, methods) => n + Object.keys(methods).length, 0);
    return `<header class="ph"><div><h1>OpenAPI cho đội phát triển</h1><p>Bộ sườn OpenAPI 3.1 được tạo từ chính API đề xuất trong catalog. Dùng để review contract, tạo client/server stub và viết contract test; chưa phải API đang chạy thật.</p></div><a class="cta" href="openapi.json" download>Tải openapi.json</a></header>`
      + `<div class="home-stats"><div><b>${Object.keys(OPENAPI.paths).length}</b><span>đường dẫn HTTP</span></div><div><b>${operationCount}</b><span>operation</span></div><div><b>${events.length}</b><span>webhook/event</span></div><div><b>${MODULES.length}</b><span>module</span></div></div>`
      + section('openapi-use', 'Dùng bộ sườn này để làm gì', `<div class="cols4"><div><h3>Review contract</h3><p>Backend, frontend và QA cùng xem path, input/output và mã lỗi trước khi code.</p></div><div><h3>Tạo stub</h3><p>Nạp <code>openapi.json</code> vào Postman, Insomnia hoặc công cụ generate client/server phù hợp với stack.</p></div><div><h3>Viết contract test</h3><p>Đối chiếu response thật với schema và chạy lại các ca nghiệp vụ liên kết ở từng màn hình.</p></div><div><h3>Giữ một nguồn</h3><p>Sửa API ở dữ liệu màn hình rồi chạy <code>node tools/openapi.cjs</code> để tạo lại file.</p></div></div>`, '<button class="cta alt" id="copyopenapi">Chép JSON vào clipboard</button>')
      + section('openapi-rules', 'Quy tắc bắt buộc khi triển khai', `<ul class="plain">${OPENAPI['x-development-rules'].map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="cap">Security scheme hiện là session cookie để thể hiện actor phía máy chủ. Backend quyết định cách phát hành phiên, CORS, CSRF và vòng đời token trước khi triển khai.</p>`)
      + `<section class="sec"><div class="states"><h2>Danh mục endpoint</h2><label class="api-filter" for="openapi-filter">Lọc endpoint<input id="openapi-filter" type="search" placeholder="Method, path, màn hình hoặc operationId…" autocomplete="off"></label></div><p class="cap">Bấm từng dòng để xem ví dụ request/response và mã lỗi. Path đã được chuẩn hóa từ mã chứng từ mẫu thành path parameter.</p></section>`
      + MODULES.map(m => {
        const list = http.filter(x => x.module === m.id);
        if (!list.length) return '';
        return `<section class="sec" data-openapi-module="${m.id}"><h2>${m.id} · ${m.name}</h2><p class="lead">${m.job}</p>${list.map(x => `<details class="api-endpoint" data-openapi-search="${esc(norm(`${x.method} ${x.path} ${x.screen.id} ${x.screen.name} ${x.operationId}`))}"><summary><span class="chip k-${x.method === 'GET' ? 'g' : 'b'}">${x.method}</span><code>${esc(x.path)}</code><small>${x.screen.id} · ${esc(x.screen.name)}</small></summary>${V.api(x.screen, false, [x.api])}<p class="cap"><code>${x.operationId}</code></p></details>`).join('')}</section>`;
      }).join('')
      + section('openapi-events', 'Webhook / sự kiện nghiệp vụ', events.map(x => `<details class="api-endpoint" data-openapi-search="${esc(norm(`${x.method} ${x.path} ${x.screen.id} ${x.operationId}`))}"><summary><span class="chip k-o">EVENT</span><code>${esc(x.path)}</code><small>${x.screen.id}</small></summary>${V.api(x.screen, false, [x.api])}</details>`).join(''), 'Ba sự kiện này nằm ở <code>webhooks</code> của OpenAPI 3.1; không phải endpoint GET/POST trên cùng backend.');
  }
  function filter(query) {
    const q = norm(query).trim();
    document.querySelectorAll('[data-openapi-search]').forEach(el => { el.hidden = q && !el.dataset.openapiSearch.includes(q); });
    document.querySelectorAll('[data-openapi-module]').forEach(el => { el.hidden = ![...el.querySelectorAll('[data-openapi-search]')].some(x => !x.hidden); });
  }
  return { page, filter };
})();
