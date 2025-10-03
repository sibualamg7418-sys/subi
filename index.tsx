/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { GoogleGenAI } from '@google/genai';

// --- DOM Element Selectors ---
const uploaderView = document.getElementById('uploader-view')!;
const loadingView = document.getElementById('loading-view')!;
const resultsView = document.getElementById('results-view')!;
const errorView = document.getElementById('error-view')!;
const allViews = [uploaderView, loadingView, resultsView, errorView];

const uploadBox = document.getElementById('upload-box')!;
const fileInput = document.getElementById('file-input') as HTMLInputElement;
const uploadButton = document.getElementById('upload-button')!;
const loadingMessage = document.getElementById('loading-message')!;
const aspectRatioSelect = document.getElementById(
  'aspect-ratio-select',
) as HTMLSelectElement;

const studioImage = document.getElementById('studio-image') as HTMLImageElement;
const lifestyleImage = document.getElementById(
  'lifestyle-image',
) as HTMLImageElement;
const featureImage = document.getElementById('feature-image') as HTMLImageElement;
const ambianceImage = document.getElementById(
  'ambiance-image',
) as HTMLImageElement;

const downloadStudio = document.getElementById(
  'download-studio',
) as HTMLAnchorElement;
const downloadLifestyle = document.getElementById(
  'download-lifestyle',
) as HTMLAnchorElement;
const downloadFeature = document.getElementById(
  'download-feature',
) as HTMLAnchorElement;
const downloadAmbiance = document.getElementById(
  'download-ambiance',
) as HTMLAnchorElement;

const resetButton = document.getElementById('reset-button')!;
const tryAgainButton = document.getElementById('try-again-button')!;
const errorMessage = document.getElementById('error-message')!;

// --- Gemini AI Initialization ---
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- State Management ---
type View = 'uploader' | 'loading' | 'results' | 'error';

function switchView(view: View) {
  allViews.forEach((v) => v.classList.remove('active'));
  document.getElementById(`${view}-view`)?.classList.add('active');
}

// --- Helper Functions ---
function fileToGenerativePart(file: File) {
  return new Promise<{ inlineData: { data: string; mimeType: string } }>(
    (resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== 'string') {
          return reject(new Error('Failed to read file as base64 string.'));
        }
        const base64Data = reader.result.split(',')[1];
        resolve({
          inlineData: {
            data: base64Data,
            mimeType: file.type,
          },
        });
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    },
  );
}

// --- Core Application Logic ---
async function handleImageUpload(file: File) {
  if (!file || !file.type.startsWith('image/')) {
    showError('Please upload a valid image file.');
    return;
  }

  switchView('loading');
  let productDescription = '';

  try {
    // Step 1: Analyze the image to identify the product
    loadingMessage.textContent = 'Analyzing product...';
    const imagePart = await fileToGenerativePart(file);

    const analysisResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          imagePart,
          {
            text: 'Analyze this image and identify the main product. Describe the product and its category in a short, descriptive phrase. Example: "a pair of red running shoes". Be concise.',
          },
        ],
      },
    });

    productDescription = analysisResponse.text.trim();
    if (!productDescription) {
      throw new Error('Could not identify the product in the image.');
    }
    console.log(`Identified product: ${productDescription}`);

    // Step 2: Generate the four marketing images in parallel
    const selectedAspectRatio = aspectRatioSelect.value;
    loadingMessage.textContent =
      'Generating marketing images... (this may take a moment)';
    const studioPrompt = `Generate an ultra-HD, 8K, photorealistic studio shot of ${productDescription}. The product should be on a clean, premium, professional background suitable for e-commerce. The lighting should be perfect, highlighting the product's details.`;
    const lifestylePrompt = `Generate an ultra-HD, 8K, photorealistic lifestyle shot of ${productDescription} in a real-life context. The image should be emotionally engaging and tell a story, designed to trigger buying impulses. Show the product in use in an appealing setting.`;
    const featurePrompt = `Generate an ultra-HD, 8K, photorealistic close-up shot of ${productDescription}, highlighting a key feature or texture. The lighting should be dramatic and emphasize the product's quality and craftsmanship.`;
    const ambiancePrompt = `Generate an ultra-HD, 8K, photorealistic shot of ${productDescription} in an artistic, ambient setting that evokes a specific mood or feeling (e.g., luxury, adventure, comfort). The focus is on the product's aspirational qualities.`;

    const [studioResult, lifestyleResult, featureResult, ambianceResult] =
      await Promise.all([
        generateImage(studioPrompt, selectedAspectRatio),
        generateImage(lifestylePrompt, selectedAspectRatio),
        generateImage(featurePrompt, selectedAspectRatio),
        generateImage(ambiancePrompt, selectedAspectRatio),
      ]);

    // Step 3: Display the results
    displayResults(
      studioResult,
      lifestyleResult,
      featureResult,
      ambianceResult,
    );
    switchView('results');
  } catch (error) {
    console.error('Image generation failed:', error);
    showError(
      `An error occurred during image generation. ${
        (error as Error).message
      }`,
    );
  }
}

async function generateImage(prompt: string, aspectRatio: string) {
  const response = await ai.models.generateImages({
    model: 'imagen-4.0-generate-001',
    prompt: prompt,
    config: {
      numberOfImages: 1,
      outputMimeType: 'image/jpeg',
      aspectRatio: aspectRatio,
    },
  });

  const imageData = response.generatedImages[0]?.image.imageBytes;
  if (!imageData) {
    throw new Error('API did not return image data.');
  }
  return `data:image/jpeg;base64,${imageData}`;
}

function displayResults(
  studioUrl: string,
  lifestyleUrl: string,
  featureUrl: string,
  ambianceUrl: string,
) {
  studioImage.src = studioUrl;
  downloadStudio.href = studioUrl;

  lifestyleImage.src = lifestyleUrl;
  downloadLifestyle.href = lifestyleUrl;

  featureImage.src = featureUrl;
  downloadFeature.href = featureUrl;

  ambianceImage.src = ambianceUrl;
  downloadAmbiance.href = ambianceUrl;
}

function showError(message: string) {
  errorMessage.textContent = message;
  switchView('error');
}

function resetApp() {
  fileInput.value = '';
  aspectRatioSelect.value = '1:1';
  studioImage.src = '';
  downloadStudio.href = '#';
  lifestyleImage.src = '';
  downloadLifestyle.href = '#';
  featureImage.src = '';
  downloadFeature.href = '#';
  ambianceImage.src = '';
  downloadAmbiance.href = '#';
  switchView('uploader');
}

// --- Event Listeners ---
uploadButton.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (file) {
    handleImageUpload(file);
  }
});

uploadBox.addEventListener('dragover', (e) => {
  e.preventDefault();
  uploadBox.classList.add('dragging');
});

uploadBox.addEventListener('dragleave', () => {
  uploadBox.classList.remove('dragging');
});

uploadBox.addEventListener('drop', (e) => {
  e.preventDefault();
  uploadBox.classList.remove('dragging');
  const file = e.dataTransfer?.files?.[0];
  if (file) {
    handleImageUpload(file);
  }
});

resetButton.addEventListener('click', resetApp);
tryAgainButton.addEventListener('click', resetApp);