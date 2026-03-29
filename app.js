const video = document.getElementById('camera-preview');
const canvas = document.getElementById('screenshot-canvas');
const capturedImage = document.getElementById('captured-image');
const scanner = document.getElementById('scanner');

const captureBtn = document.getElementById('capture-btn');
const retakeBtn = document.getElementById('retake-btn');

const loader = document.getElementById('loader');
const results = document.getElementById('results');
const productNameEl = document.getElementById('product-name');

// Shopping Links
const linkAmazon = document.getElementById('link-amazon');
const linkDaraz = document.getElementById('link-daraz');
const linkAlibaba = document.getElementById('link-alibaba');
const linkAliExpress = document.getElementById('link-aliexpress');
const linkEbay = document.getElementById('link-ebay');
const linkFlipkart = document.getElementById('link-flipkart');

let stream = null;

// Initialize camera
async function setupCamera() {
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' }, // prioritize back camera
            audio: false
        });
        video.srcObject = stream;
        video.classList.remove('hidden');
        capturedImage.classList.add('hidden');
        scanner.classList.remove('hidden');
    } catch (err) {
        console.error("Error accessing camera:", err);
        alert("Camera access is required for Smart Lens to work.");
    }
}

// Start application
setupCamera();

// Capture image
captureBtn.addEventListener('click', async () => {
    // UI updates
    captureBtn.classList.add('hidden');
    retakeBtn.classList.remove('hidden');
    scanner.classList.add('hidden');
    
    // Draw video frame to canvas
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    
    // Convert to base64
    const imageDataUrl = canvas.toDataURL('image/jpeg', 0.8);
    
    // Show static image and hide video
    capturedImage.src = imageDataUrl;
    capturedImage.classList.remove('hidden');
    video.classList.add('hidden');
    
    // Stop video track temporarily to save power (optional, but let's just leave it or stop it)
    if(stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    // Call Gemini
    await identifyProduct(imageDataUrl);
});

// Retake image
retakeBtn.addEventListener('click', () => {
    results.classList.add('hidden');
    loader.classList.add('hidden');
    retakeBtn.classList.add('hidden');
    captureBtn.classList.remove('hidden');
    
    setupCamera(); // restart camera
});

// Call Gemini API
async function identifyProduct(base64Image) {
    loader.classList.remove('hidden');
    results.classList.add('hidden');

    // Extract base64 without the data URI prefix
    const base64Data = base64Image.split(',')[1];

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

    const requestBody = {
        contents: [{
            parts: [
                {text: "Act as an expert shopping assistant. Identify the primary object in this image with extreme accuracy. Bias your recognition heavily towards smartphones, consumer electronics, earbuds/TWS, fashion, and gadgets before assuming household or cleaning items. Return ONLY a highly optimized e-commerce search query (2 to 7 words maximum). NEVER output sentences, explanations, or apologies. Just return the short search keywords. If the object is a phone case or earbuds, analyze the cutouts/shape to include the exact model. If you cannot identify the exact model, just provide the closest generic descriptive keywords. OUTPUT EXACTLY ONE SHORT STRING AND STOP."},
                {
                    inline_data: {
                        mime_type: "image/jpeg",
                        data: base64Data
                    }
                }
            ]
        }],
        tools: [
            { googleSearch: {} }
        ]
    };

    try {
        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        
        if (!response.ok) {
            console.error("API Error details:", data);
            const errorMessage = data.error && data.error.message ? data.error.message : response.statusText;
            showResults(`API Error: ${errorMessage}`);
            return;
        }

        if (data && data.candidates && data.candidates.length > 0) {
            const rawText = data.candidates[0].content.parts[0].text;
            let productName = rawText.trim().replace(/\n/g, ""); // clean up result
            
            showResults(productName);
        } else {
            console.error("Unexpected response structure:", data);
            showResults("Could not identify product. Try again!");
        }

    } catch (error) {
        console.error("Gemini API Error:", error);
        showResults("API Error. Please format image or key.");
    } finally {
        loader.classList.add('hidden');
    }
}

// Display results and generate links
function showResults(productName) {
    productNameEl.innerText = productName;
    
    const query = encodeURIComponent(productName);
    
    // Update hrefs
    linkAmazon.href = `https://www.amazon.com/s?k=${query}`;
    linkDaraz.href = `https://www.daraz.pk/catalog/?q=${query}`;
    linkAlibaba.href = `https://www.alibaba.com/trade/search?SearchText=${query}`;
    linkAliExpress.href = `https://www.aliexpress.com/wholesale?SearchText=${query}`;
    linkEbay.href = `https://www.ebay.com/sch/i.html?_nkw=${query}`;
    linkFlipkart.href = `https://www.flipkart.com/search?q=${query}`;
    
    results.classList.remove('hidden');
}
