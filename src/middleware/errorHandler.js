import { TaskServiceError } from '../services/taskService.js';

const serviceErrors = new Map([
  ['INVALID_INPUT', [400, 'VALIDATION_ERROR', 'İstek verileri geçersiz.']],
  ['INVALID_ID', [400, 'INVALID_ID', 'Görev kimliği geçerli bir UUID v4 olmalıdır.']],
  ['NOT_FOUND', [404, 'TASK_NOT_FOUND', 'Görev bulunamadı.']],
  ['STORAGE_ERROR', [500, 'INTERNAL_ERROR', 'İşlem sırasında bir sunucu hatası oluştu.']],
]);
const applicationErrors = new Map([
  ['INVALID_QUERY', [400, 'INVALID_QUERY', 'Sorgu parametreleri geçersiz.']],
  ['ROUTE_NOT_FOUND', [404, 'ROUTE_NOT_FOUND', 'Endpoint bulunamadı.']],
  ['UNSUPPORTED_MEDIA_TYPE', [415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type application/json olmalıdır.']],
]);

export class AppError extends Error {
  constructor(code, status, message) { super(message); this.code = code; this.status = status; }
}

function responseFor(error) {
  if (error instanceof TaskServiceError && serviceErrors.has(error.code)) return serviceErrors.get(error.code);
  if (error instanceof AppError && applicationErrors.has(error.code)) return applicationErrors.get(error.code);
  if (error?.type === 'entity.parse.failed') return [400, 'INVALID_JSON', 'Geçerli bir JSON gövdesi gönderin.'];
  if (error?.type === 'entity.too.large') return [413, 'PAYLOAD_TOO_LARGE', 'İstek gövdesi izin verilen boyutu aşıyor.'];
  if (error?.type === 'charset.unsupported' || error?.type === 'encoding.unsupported') return [415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type application/json olmalıdır.'];
  return [500, 'INTERNAL_ERROR', 'İşlem sırasında bir sunucu hatası oluştu.'];
}

export default function errorHandler(error, request, response, next) {
  if (response.headersSent) return next(error);
  const [status, code, message] = responseFor(error);
  return response.status(status).json({ error: { code, message } });
}
