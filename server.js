const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require('multer');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('path');

ffmpeg.setFfmpegPath(
    'C:\\Users\\akash\\Dropbox\\ffmpeg-9.1-essentials_build\\bin\\ffmpeg.exe'
);

ffmpeg.setFfprobePath(
    'C:\\Users\\akash\\Dropbox\\ffmpeg-9.1-essentials_build\\bin\\ffprobe.exe'
);

const fs = require('fs/promises');
const os = require('os');
const path = require('path');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// MIDDLEWARE
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// FILE UPLOAD CONFIGURATION
const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: {
        fileSize: 100 * 1024 * 1024
    }
});

// HOME ROUTE
app.get('/', (req, res) => {
    res.json({
        status: 'ONLINE',
        system: 'MATRIX CONVERTER',
        version: '1.0.0',
        message: 'MATRIX CONVERTER backend is running successfully.'
    });
});

// HEALTH CHECK
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        server: 'ONLINE'
    });
});

// FILE UPLOAD TEST
app.post('/api/upload', upload.single('file'), (req, res) => {

    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: 'No file uploaded.'
        });
    }

    res.json({
        success: true,
        message: 'File uploaded successfully.',
        file: {
            originalName: req.file.originalname,
            size: req.file.size,
            mimeType: req.file.mimetype
        }
    });
});


// ====================================
// MATRIX IMAGE CONVERSION ENGINE
// ====================================

app.post('/api/convert/image', upload.single('file'), async (req, res) => {

    try {

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please upload an image.'
            });
        }

        const outputFormat = req.body.format?.toLowerCase();

        const allowedFormats = [
            'png',
            'jpg',
            'jpeg',
            'webp',
            'avif',
            'tiff'
        ];

        if (!allowedFormats.includes(outputFormat)) {
            return res.status(400).json({
                success: false,
                message: 'Unsupported output format.'
            });
        }

        const image = sharp(req.file.buffer);
        const metadata = await image.metadata();

        const allowedInputs = [
            'png',
            'jpeg',
            'webp',
            'avif',
            'tiff'
        ];

        if (!allowedInputs.includes(metadata.format)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid or unsupported image file.'
            });
        }

        const format = outputFormat === 'jpg'
            ? 'jpeg'
            : outputFormat;

        const convertedBuffer = await sharp(req.file.buffer)
            .rotate()
            .toFormat(format)
            .toBuffer();

        const filename = `matrix-converted-${Date.now()}.${outputFormat === 'jpeg' ? 'jpg' : outputFormat}`;

        res.setHeader('Content-Type', `image/${format}`);

        res.setHeader(
            'Content-Disposition',
            `attachment; filename="${filename}"`
        );

        res.setHeader('Content-Length', convertedBuffer.length);

        res.send(convertedBuffer);

    } catch (error) {

        console.error('IMAGE CONVERSION ERROR:', error);

        res.status(500).json({
            success: false,
            message: 'Image conversion failed.'
        });

    }

});


// ====================================
// MATRIX AUDIO CONVERSION ENGINE
// ====================================

app.post('/api/convert/audio', upload.single('file'), async (req, res) => {

    let tempDirectory;

    try {

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please upload an audio file.'
            });
        }

        const outputFormat = req.body.format?.toLowerCase();

        const allowedInputs = [
            'mp3',
            'wav',
            'm4a',
            'aac',
            'ogg',
            'flac',
            'wma',
            'mp4',
            'webm'
        ];

        const allowedOutputs = [
            'mp3',
            'wav',
            'aac',
            'ogg',
            'flac'
        ];

        const originalExtension = path.extname(req.file.originalname)
            .toLowerCase()
            .replace('.', '');

        if (!allowedInputs.includes(originalExtension)) {
            return res.status(400).json({
                success: false,
                message: 'Unsupported input audio format.'
            });
        }

        if (!allowedOutputs.includes(outputFormat)) {
            return res.status(400).json({
                success: false,
                message: 'Unsupported output audio format.'
            });
        }

        // CREATE TEMPORARY DIRECTORY
        tempDirectory = await fs.mkdtemp(
            path.join(os.tmpdir(), 'matrix-converter-')
        );

        const inputPath = path.join(
            tempDirectory,
            `input.${originalExtension}`
        );

        const outputPath = path.join(
            tempDirectory,
            `output.${outputFormat}`
        );

        // SAVE UPLOADED FILE TEMPORARILY
        await fs.writeFile(inputPath, req.file.buffer);

        // CONVERT USING FFMPEG
        await new Promise((resolve, reject) => {

            const command = ffmpeg(inputPath);

            if (outputFormat === 'aac') {
                command
                    .audioCodec('aac')
                    .format('ipod');
            } else {
                command.toFormat(outputFormat);
            }

            command
                .on('start', () => {
                    console.log('AUDIO CONVERSION STARTED');
                })
                .on('end', resolve)
                .on('error', reject)
                .save(outputPath);

        });

        // READ CONVERTED FILE
        const convertedBuffer = await fs.readFile(outputPath);

        const mimeTypes = {
            mp3: 'audio/mpeg',
            wav: 'audio/wav',
            aac: 'audio/aac',
            ogg: 'audio/ogg',
            flac: 'audio/flac'
        };

        const filename = `matrix-converted-${Date.now()}.${outputFormat}`;

        // DOWNLOAD RESPONSE
        res.setHeader(
            'Content-Type',
            mimeTypes[outputFormat]
        );

        res.setHeader(
            'Content-Disposition',
            `attachment; filename="${filename}"`
        );

        res.setHeader(
            'Content-Length',
            convertedBuffer.length
        );

        res.send(convertedBuffer);

        console.log('AUDIO CONVERSION SUCCESSFUL');

    } catch (error) {

        console.error('AUDIO CONVERSION ERROR:', error);

        if (!res.headersSent) {
            res.status(500).json({
                success: false,
                message: 'Audio conversion failed.'
            });
        }

    } finally {

        // DELETE TEMPORARY FILES
        if (tempDirectory) {
            await fs.rm(tempDirectory, {
                recursive: true,
                force: true
            }).catch(console.error);
        }

    }

});

// ====================================
// MATRIX VIDEO CONVERSION ENGINE
// ====================================

app.post('/api/convert/video', upload.single('file'), async (req, res) => {

    let tempDirectory;

    try {

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'Please upload a video.'
            });
        }

        const outputFormat = req.body.format?.toLowerCase();

        const allowedInputs = [
            'mp4',
            'webm',
            'mov',
            'mkv',
            'avi'
        ];

        const allowedOutputs = [
            'mp4',
            'webm',
            'mov',
            'mkv',
            'avi'
        ];

        const originalExtension = path.extname(req.file.originalname)
            .toLowerCase()
            .replace('.', '');

        if (!allowedInputs.includes(originalExtension)) {
            return res.status(400).json({
                success: false,
                message: 'Unsupported input video format.'
            });
        }

        if (!allowedOutputs.includes(outputFormat)) {
            return res.status(400).json({
                success: false,
                message: 'Unsupported output video format.'
            });
        }

        // CREATE TEMPORARY DIRECTORY
        tempDirectory = await fs.mkdtemp(
            path.join(os.tmpdir(), 'matrix-video-')
        );

        const inputPath = path.join(
            tempDirectory,
            `input.${originalExtension}`
        );

        const outputPath = path.join(
            tempDirectory,
            `output.${outputFormat}`
        );

        // SAVE UPLOADED VIDEO
        await fs.writeFile(inputPath, req.file.buffer);

        // VERIFY VIDEO STREAM
        const metadata = await new Promise((resolve, reject) => {
            ffmpeg.ffprobe(inputPath, (error, data) => {
                if (error) reject(error);
                else resolve(data);
            });
        });

        const hasVideo = metadata.streams.some(
            stream => stream.codec_type === 'video'
        );

        if (!hasVideo) {
            return res.status(400).json({
                success: false,
                message: 'Uploaded file does not contain a video stream.'
            });
        }

        // FORMAT MAPPING
        const formatMapping = {
            mp4: 'mp4',
            webm: 'webm',
            mov: 'mov',
            mkv: 'matroska',
            avi: 'avi'
        };

        // VIDEO CONVERSION
        await new Promise((resolve, reject) => {

            const command = ffmpeg(inputPath);

            // WEBM OPTIMIZATION
            if (outputFormat === 'webm') {

                command
                    .videoCodec('libvpx-vp9')
                    .outputOptions([
                        '-deadline realtime',
                        '-cpu-used 8',
                        '-crf 35',
                        '-b:v 0'
                    ]);

            }

            command
                .on('progress', (progress) => {
                    console.log('VIDEO PROGRESS:', progress.percent);
                })
                .toFormat(formatMapping[outputFormat])
                .on('start', () => {
                    console.log('VIDEO CONVERSION STARTED');
                })
                .on('end', resolve)
                .on('error', reject)
                .save(outputPath);

        });

        // READ CONVERTED VIDEO
        const convertedBuffer = await fs.readFile(outputPath);

        const mimeTypes = {
            mp4: 'video/mp4',
            webm: 'video/webm',
            mov: 'video/quicktime',
            mkv: 'video/x-matroska',
            avi: 'video/x-msvideo'
        };

        const filename = `matrix-converted-${Date.now()}.${outputFormat}`;

        res.setHeader(
            'Content-Type',
            mimeTypes[outputFormat]
        );

        res.setHeader(
            'Content-Disposition',
            `attachment; filename="${filename}"`
        );

        res.setHeader(
            'Content-Length',
            convertedBuffer.length
        );

        res.send(convertedBuffer);

        console.log('VIDEO CONVERSION SUCCESSFUL');

    } catch (error) {

        console.error('VIDEO CONVERSION ERROR:', error);

        if (!res.headersSent) {
            res.status(500).json({
                success: false,
                message: 'Video conversion failed.'
            });
        }

    } finally {

        // DELETE TEMPORARY FILES
        if (tempDirectory) {
            await fs.rm(tempDirectory, {
                recursive: true,
                force: true
            }).catch(console.error);
        }

    }

});


// START SERVER
app.listen(PORT, () => {

    console.log(`
========================================
       MATRIX CONVERTER
========================================
       SERVER STATUS: ONLINE
       PORT: ${PORT}
       IMAGE ENGINE: READY
       AUDIO ENGINE: READY
========================================
    `);

});
