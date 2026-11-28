const express = require('express');
const cors = require('cors');
const multer = require('multer');
const sharp = require('sharp');

const app = express();
app.use(cors()); // Allows cross-origin requests from your frontend

app.get('/health', (req, res) => {
  res.status(200).send('ok');
});

const upload = multer({ storage: multer.memoryStorage() }); // Store uploaded files in memory

app.post('/api/resize', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
        return res.status(400).json({ error: 'No image file uploaded.' });
    }
    if (!req.body.targetSizeKB) {
        return res.status(400).json({ error: 'Target size in KB is required.' });
    }

    const targetSizeKB = parseInt(req.body.targetSizeKB, 10);
    if (isNaN(targetSizeKB) || targetSizeKB < 1) {
         return res.status(400).json({ error: 'Invalid target size provided.' });
    }

    const imageBuffer = req.file.buffer;
    const targetBytes = targetSizeKB * 1024;

    const metadata = await sharp(imageBuffer).metadata();
    const originalWidth = metadata.width;
    const originalHeight = metadata.height;

    const needsFlatten = metadata.hasAlpha && req.file.mimetype !== 'image/png';
    const outputFormat = (req.file.mimetype === 'image/png' && !metadata.hasAlpha) ? 'png' : 'jpeg';

    const encodeFromRaw = (rawData, info, quality) => {
      const pipeline = sharp(rawData, {
        raw: { width: info.width, height: info.height, channels: info.channels }
      });
      if (outputFormat === 'png') {
        return pipeline.png({ quality, palette: true, effort: 4 }).toBuffer();
      }
      return pipeline.jpeg({ quality }).toBuffer();
    };

    const resizeToRaw = (width) => {
      const height = Math.max(1, Math.round(originalHeight * (width / originalWidth)));
      let pipeline = sharp(imageBuffer).resize({ width, height });
      if (needsFlatten) {
        pipeline = pipeline.flatten({ background: { r: 255, g: 255, b: 255 } });
      }
      return pipeline.raw().toBuffer({ resolveWithObject: true });
    };

    let bestBuf = null;
    let bestDiff = Infinity;

    const updateBest = (buf) => {
      const diff = Math.abs(buf.length - targetBytes);
      // Prefer results at or under targetBytes, or closer to targetBytes
      const bestIsOver = bestBuf && bestBuf.length > targetBytes;
      const curIsUnder = buf.length <= targetBytes;
      if (
        !bestBuf ||
        (curIsUnder && bestIsOver) ||
        (curIsUnder === !bestIsOver && diff < bestDiff)
      ) {
        bestBuf = buf;
        bestDiff = diff;
      }
    };

    const binarySearchQuality = async (rawData, info, lowQ, highQ) => {
      let minQ = lowQ;
      let maxQ = highQ;
      while (minQ <= maxQ) {
        const q = Math.round((minQ + maxQ) / 2);
        const buf = await encodeFromRaw(rawData, info, q);
        updateBest(buf);
        if (buf.length > targetBytes) {
          maxQ = q - 1;
        } else if (buf.length < targetBytes) {
          minQ = q + 1;
        } else {
          return true; // Exact match
        }
        if (bestBuf && bestBuf.length <= targetBytes && bestDiff <= 1024) {
          return true;
        }
      }
      return false;
    };

    const minWidth = Math.max(10, Math.round(originalWidth * 0.1));
    // Tolerance: within 2% of target or 1KB, whichever is larger
    const tolerance = Math.max(1024, Math.round(targetBytes * 0.02));

    // Binary search over width to find the largest resolution that fits targetBytes
    let lowW = minWidth;
    let highW = originalWidth;
    let done = false;

    while (lowW <= highW && !done) {
      const midW = (lowW === originalWidth) ? originalWidth : Math.round((lowW + highW) / 2);
      // On first iteration, try originalWidth first to avoid unnecessary downscaling
      const targetW = (bestBuf === null) ? originalWidth : midW;

      const { data: rawData, info } = await resizeToRaw(targetW);

      const minQualityBuf = await encodeFromRaw(rawData, info, 15);
      updateBest(minQualityBuf);

      if (minQualityBuf.length > targetBytes) {
        // Even low quality is too large at this width; must shrink width
        if (targetW === originalWidth) {
          highW = originalWidth - 1;
        } else {
          highW = targetW - 1;
        }
        continue;
      }

      const highQualityBuf = await encodeFromRaw(rawData, info, 85);
      updateBest(highQualityBuf);

      if (highQualityBuf.length <= targetBytes) {
        if (targetW === originalWidth) {
          // Original width fits even at q=85; search [85..100] and finish
          await binarySearchQuality(rawData, info, 85, 100);
          done = true;
        } else {
          // Fits at q=85, try a larger width if possible
          if (bestDiff <= tolerance) {
            done = true;
          } else {
            lowW = targetW + 1;
          }
        }
      } else {
        // Target lies between q=15 and q=85 at this width — binary search quality
        await binarySearchQuality(rawData, info, 16, 84);
        if (bestBuf && bestBuf.length <= targetBytes && bestDiff <= tolerance) {
          done = true;
        } else {
          // Narrow width range slightly or finish if step is small
          if (targetW === originalWidth) {
            done = true;
          } else {
            lowW = targetW + 1;
          }
        }
      }

      // Stop if width range has converged to < 3% difference
      if (highW - lowW < Math.max(5, Math.round(originalWidth * 0.03))) {
        break;
      }
    }

    if (!bestBuf) {
      return res.status(400).json({ error: 'Target size too small for this image.' });
    }

    // Set content type based on the output format
    const finalMetadata = await sharp(bestBuf).metadata();
    let contentType = 'image/jpeg'; // Default
    if (finalMetadata.format === 'png') {
        contentType = 'image/png';
    } else if (finalMetadata.format === 'webp') {
        contentType = 'image/webp';
    } // Add other formats if needed

    res.set('Content-Type', contentType);
    res.send(bestBuf);

  } catch (err) {
    console.error('Image processing error:', err);
    res.status(500).json({ error: 'Image processing failed.' });
  }
});

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`)); 