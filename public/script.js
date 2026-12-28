const fileInput = document.getElementById('fileInput');
const browseBtn = document.getElementById('browseBtn');
const uploadBox = document.getElementById('uploadBox');
const fileInfo = document.getElementById('fileInfo');
const formatSelect = document.getElementById('formatSelect');
const convertBtn = document.getElementById('convertBtn');
const result = document.getElementById('result');

let selectedFile = null;

// SUPPORTED FORMATS
const supportedFormats = {

    image: ['png', 'jpg', 'jpeg', 'webp', 'avif', 'tiff'],

    audio: ['mp3', 'wav', 'ogg', 'aac', 'flac', 'm4a'],

    video: ['mp4', 'webm', 'mov', 'mkv', 'avi'],

    document: ['pdf', 'docx', 'txt']

};

// OUTPUT FORMATS
const audioOutputFormats = ['mp3', 'wav', 'aac', 'ogg', 'flac'];

const videoOutputFormats = ['mp4', 'webm', 'mov', 'mkv', 'avi'];

// BROWSE BUTTON
browseBtn.addEventListener('click', () => {
    fileInput.click();
});

// FILE SELECTION
fileInput.addEventListener('change', (event) => {

    const file = event.target.files[0];

    if (file) {
        handleFile(file);
    }

});

// DRAG EFFECT
uploadBox.addEventListener('dragover', (event) => {

    event.preventDefault();

    uploadBox.style.borderColor = '#00ff88';

});

// DROP EFFECT
uploadBox.addEventListener('dragleave', () => {

    uploadBox.style.borderColor = '#00ff8860';

});

// DROP FILE
uploadBox.addEventListener('drop', (event) => {

    event.preventDefault();

    uploadBox.style.borderColor = '#00ff8860';

    const file = event.dataTransfer.files[0];

    if (file) {
        handleFile(file);
    }

});

// DETECT FILE TYPE
function detectFileType(file) {

    const extension = file.name
        .split('.')
        .pop()
        .toLowerCase();

    for (const category in supportedFormats) {

        if (supportedFormats[category].includes(extension)) {

            return {
                category,
                extension
            };

        }

    }

    return null;

}

// HANDLE FILE
function handleFile(file) {

    result.innerHTML = '';

    if (file.size > 100 * 1024 * 1024) {

        fileInfo.innerHTML = '❌ Maximum file size is 100 MB.';

        selectedFile = null;

        formatSelect.innerHTML = '<option value="">SELECT FORMAT</option>';

        return;

    }

    const detected = detectFileType(file);

    if (!detected) {

        fileInfo.innerHTML = '❌ Unsupported file format.';

        selectedFile = null;

        formatSelect.innerHTML = '<option value="">SELECT FORMAT</option>';

        return;

    }

    selectedFile = file;

    const size = (file.size / (1024 * 1024)).toFixed(2);

    fileInfo.innerHTML = `
        <div style="margin-top:15px;">
            <strong>FILE:</strong> ${escapeHTML(file.name)}<br>
            <strong>SIZE:</strong> ${size} MB<br>
            <strong>TYPE:</strong> ${detected.category.toUpperCase()}<br>
            <strong>FORMAT:</strong> ${detected.extension.toUpperCase()}
        </div>
    `;

    populateFormats(detected);

}

// POPULATE OUTPUT FORMATS
function populateFormats(detected) {

    formatSelect.innerHTML = '<option value="">SELECT FORMAT</option>';

    let formats = [];

    if (detected.category === 'image') {

        formats = supportedFormats.image;

    } else if (detected.category === 'audio') {

        formats = audioOutputFormats;

    } else if (detected.category === 'video') {

        formats = videoOutputFormats;

    } else {

        formats = supportedFormats[detected.category];

    }

    formats.forEach(format => {

        if (format === detected.extension) {
            return;
        }

        const option = document.createElement('option');

        option.value = format;

        option.textContent = format.toUpperCase();

        formatSelect.appendChild(option);

    });

}

// HTML ESCAPING
function escapeHTML(value) {

    return value.replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);

}

// DOWNLOAD CONVERTED FILE
function downloadConvertedFile(blob, outputFormat) {

    const downloadURL = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = downloadURL;

    link.download = `matrix-converted-${Date.now()}.${outputFormat}`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => {

        URL.revokeObjectURL(downloadURL);

    }, 2000);

}

// ====================================
// MATRIX CONVERSION CONTROLLER
// ====================================

convertBtn.addEventListener('click', async () => {

    if (!selectedFile) {

        result.innerHTML = '❌ Please select a file first.';

        return;

    }

    const outputFormat = formatSelect.value;

    if (!outputFormat) {

        result.innerHTML = '❌ Please select an output format.';

        return;

    }

    const detected = detectFileType(selectedFile);

    if (!detected) {

        result.innerHTML = '❌ Unsupported file format.';

        return;

    }

    // IMAGE CONVERSION
    if (detected.category === 'image') {

        await convertFile(
            '/api/convert/image',
            outputFormat,
            'IMAGE'
        );

        return;

    }

    // AUDIO CONVERSION
    if (detected.category === 'audio') {

        await convertFile(
            '/api/convert/audio',
            outputFormat,
            'AUDIO'
        );

        return;

    }

    // VIDEO CONVERSION
    if (detected.category === 'video') {

        await convertFile(
            '/api/convert/video',
            outputFormat,
            'VIDEO'
        );

        return;

    }

    result.innerHTML = `
        <p style="color:#ffbb55;margin-top:20px;">
            ⚠️ THIS FORMAT IS NOT AVAILABLE YET.
        </p>
    `;

});

// ====================================
// UNIVERSAL CONVERSION FUNCTION
// ====================================

async function convertFile(apiRoute, outputFormat, conversionType) {

    try {

        convertBtn.disabled = true;

        convertBtn.textContent = 'CONVERTING...';

        result.innerHTML = `
            <p style="color:#00ff88;margin-top:20px;">
                ⚡ PROCESSING ${conversionType}...
                <br><br>
                PLEASE WAIT.
            </p>
        `;

        const formData = new FormData();

        formData.append('file', selectedFile);

        formData.append('format', outputFormat);

        const response = await fetch(apiRoute, {

            method: 'POST',

            body: formData

        });

        if (!response.ok) {

            let errorMessage = 'Conversion failed.';

            try {

                const errorData = await response.json();

                errorMessage = errorData.message || errorMessage;

            } catch (error) {

                errorMessage = 'Server error. Please try again.';

            }

            throw new Error(errorMessage);

        }

        const blob = await response.blob();

        downloadConvertedFile(blob, outputFormat);

        result.innerHTML = `
            <p style="color:#00ff88;margin-top:20px;">
                ✓ ${conversionType} CONVERTED SUCCESSFULLY!
                <br><br>
                OUTPUT FORMAT: ${outputFormat.toUpperCase()}
                <br><br>
                YOUR DOWNLOAD HAS STARTED.
            </p>
        `;

    } catch (error) {

        result.innerHTML = `
            <p style="color:#ff5555;margin-top:20px;">
                ❌ ${escapeHTML(error.message)}
            </p>
        `;

    } finally {

        convertBtn.disabled = false;

        convertBtn.textContent = 'CONVERT FILE →';

    }

}