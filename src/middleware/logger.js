function safePath(request) {
  return String(request.originalUrl || request.url || '/').split('?')[0]
    .replace(/[\u0000-\u001f\u007f]/g, (character) => `\\x${character.charCodeAt(0).toString(16).padStart(2, '0')}`);
}

export function createLogger(write = console.log) {
  return (request, response, next) => {
    // Logger yalnızca isteği kaydeder; yanıt ve hata akışı sonraki middleware'e aittir.
    write(`[${new Date().toISOString()}] ${request.method} ${safePath(request)}`);
    next();
  };
}

export default createLogger();
