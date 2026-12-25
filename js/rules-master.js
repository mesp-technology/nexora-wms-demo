// Quy tắc nghiệp vụ nền: Dữ liệu gốc (MD-01..03) và Sơ đồ kho (LO-01..03), hàm thuần không sửa SEED.
Object.assign(RULES, (() => {
  const no = (code, more) => ({ ok: false, code, ...more });
  const yes = (code, more) => ({ ok: true, ...more, code });

  // MD-01: thêm hoặc sửa SKU & đơn vị quy đổi
  function saveSku({ sku, name, base, uoms = {}, lot = false, expiry = false, serial = false, temp = 'AMBIENT', kgBase = 0, group = 'GENERAL', role, user }) {
    const stop = RULES.deny('md.edit', { role, user });
    if (stop) return no(stop);
    if (!sku?.trim() || !name?.trim() || !base?.trim()) return no('MD_SKU_REQUIRED');
    if (uoms[base] !== 1 || Object.values(uoms).some(v => !Number.isInteger(v) || v < 1)) return no('MD_UOM_INVALID');
    if (!(kgBase > 0)) return no('MD_WEIGHT_INVALID');
    if (!SEED.itemGroups.some(g => g.code === group)) return no('MD_GROUP_INVALID');
    if (serial && expiry) return no('MD_SERIAL_EXPIRY_CONFLICT');
    const used = SEED.inventory.some(r => r.sku === sku);
    const old = RULES.item(sku);
    if (old && used && (old.lot !== lot || old.expiry !== expiry || old.serial !== serial || old.base !== base || old.group !== group)) {
      return no('MD_TRACKING_LOCKED');
    }
    return yes('OK', { sku, isNew: !old, trackingLocked: used });
  }

  // MD-02: thêm hoặc khóa đối tác (nhà cung cấp / chủ hàng)
  function savePartner({ code, name, active = true, role, user }) {
    const stop = RULES.deny('md.edit', { role, user });
    if (stop) return no(stop);
    if (!code?.trim() || !name?.trim()) return no('MD_PARTNER_REQUIRED');
    if (!active && SEED.inventory.some(r => r.owner === code && r.onHand > 0)) return no('MD_PARTNER_HAS_STOCK');
    const running = ['BUY', 'STORE'].some(k => RULES.termOn(code, SEED.today, k)) || SEED.contracts.some(c => c.supplier === code && c.status === 'SIGNED' && c.from > SEED.today);
    if (!active && running) return no('MD_PARTNER_ACTIVE_CONTRACT');
    return yes('OK', { partnerCode: code, active, isNew: !SEED.suppliers.some(s => s.code === code) });
  }

  // MD-03: kiểm nạp danh mục SKU từ Excel theo nguyên tắc tất cả hợp lệ mới nạp
  function importSkuRows({ rows = [], role, user }) {
    const stop = RULES.deny('md.edit', { role, user });
    if (stop) return no(stop);
    if (!rows.length) return no('IG_FILE_EMPTY');
    const errors = [], seen = new Set();
    rows.forEach((r, idx) => {
      const row = idx + 2;
      if (!r.sku?.trim() || !r.name?.trim()) errors.push({ row, code: 'MD_SKU_REQUIRED' });
      else if (seen.has(r.sku)) errors.push({ row, code: 'MD_SKU_DUPLICATE' });
      else if (!Number.isInteger(r.factor) || r.factor < 1) errors.push({ row, code: 'MD_UOM_INVALID' });
      else if (!(r.kgBase > 0)) errors.push({ row, code: 'MD_WEIGHT_INVALID' });
      else if (r.group && !SEED.itemGroups.some(g => g.code === r.group)) errors.push({ row, code: 'MD_GROUP_INVALID' });
      seen.add(r.sku);
    });
    return errors.length ? no('EXCEL_HAS_ERRORS', { errors }) : yes('OK', { count: rows.length });
  }

  // LO-02: cấu hình ô kệ (nhiệt độ, tải trọng, dành riêng đối tác)
  function saveLocation({ code, zone, temp, maxKg, dedicatedTo = null, role, user, managerPresent = false }) {
    const stop = RULES.deny('lo.edit', { role, user, managerPresent });
    if (stop) return no(stop);
    if (!/^[A-Z]-\d{2}-\d-\d{2}$/.test(code || '')) return no('LO_CODE_INVALID');
    if (!['STORAGE', 'QUARANTINE', 'RECEIVING'].includes(zone)) return no('LO_ZONE_INVALID');
    if (!['AMBIENT', 'COOL'].includes(temp)) return no('LO_TEMP_INVALID');
    if (!(maxKg > 0)) return no('LO_MAXKG_INVALID');
    if (dedicatedTo && !SEED.suppliers.some(s => s.code === dedicatedTo)) return no('OWNER_UNKNOWN');
    const old = SEED.locations.find(l => l.code === code);
    if (old?.lpn && (old.temp !== temp || old.zone !== zone)) return no('LO_OCCUPIED_CHANGE');
    return yes('OK', { locCode: code, zone, temp, maxKg, dedicatedTo, isNew: !old });
  }

  // LO-03: in nhãn mã vạch vị trí hàng loạt
  function printLocationLabels({ codes = [], role, user, managerPresent = false }) {
    const stop = RULES.deny('lo.edit', { role, user, managerPresent });
    if (stop) return no(stop);
    if (!codes.length) return no('LO_NO_CODES');
    const bad = codes.find(c => !SEED.locations.some(l => l.code === c));
    if (bad) return no('LO_NOT_FOUND', { locCode: bad });
    return yes('OK', { labels: codes.length, prefix: SEED.warehouse.code });
  }

  return { saveSku, savePartner, importSkuRows, saveLocation, printLocationLabels };
})());
