FROM nginx:alpine
COPY . /usr/share/nginx/html
# Cloudflare và trình duyệt giữ js, css, ảnh nhiều giờ. Gắn số phiên bản mỗi lần dựng để không ai chạy lẫn tệp cũ với tệp mới.
RUN cd /usr/share/nginx/html && V=$(date +%s) && sed -i -E "s/(src|href)=\"([^\":?#]+\.(js|css|jpg|svg|png))\"/\1=\"\2?v=$V\"/g" index.html print.html guide/demo-guide.html
EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --retries=5 CMD wget -q -O /dev/null http://127.0.0.1/ || exit 1
