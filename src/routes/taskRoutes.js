import { Router } from 'express';

// Router, görev yollarını uygulama yapılandırmasından ayırır.
const router = Router();

// Bu geçici doğrulama handler'ı Aşama 04'te gerçek listeleme controller'ı ile değiştirilecektir.
router.get('/', (req, res) => {
  // JSON yanıtı yalnızca routing altyapısını doğrular; görev verisi içermez.
  res.status(200).json({
    message: 'Görev routing altyapısı çalışıyor.',
    implemented: false,
  });
});

export default router;
