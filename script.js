// Main application state
const state = {
  selectedGarment: null,
  userImage: null,
  tryOnResults: [],
  isProcessing: false,
  bodyPixNet: null,
  currentGarmentType: null
};

// DOM Elements
const elements = {
  // Input elements
  dropZone: document.getElementById('dropZone'),
  imageInput: document.getElementById('imageInput'),
  openCamera: document.getElementById('openCamera'),
  video: document.getElementById('video'),
  
  // Garment selection
  garmentOptions: document.querySelectorAll('.garment-option'),
  garmentGallery: document.getElementById('garmentGallery'),
  
  // Preview elements
  previewImage: document.getElementById('previewImage'),
  previewCanvas: document.getElementById('previewCanvas'),
  previewCtx: document.getElementById('previewCanvas').getContext('2d'),
  previewContainer: document.getElementById('previewContainer'),
  loadingOverlay: document.getElementById('loadingOverlay'),
  
  // Action buttons
  tryOnBtn: document.getElementById('tryOnBtn'),
  resetBtn: document.getElementById('resetBtn'),
  downloadBtn: document.getElementById('downloadBtn'),
  
  // Gallery
  gallery: document.getElementById('gallery')
};

// Sample garment data (in a real app, this would come from a server)
const GARMENTS = {
  top: [
    { id: 't-shirt-1', name: 'Basic T-Shirt', image: 'https://via.placeholder.com/300x400/3b82f6/ffffff?text=T-Shirt+1', type: 'top' },
    { id: 'shirt-1', name: 'Casual Shirt', image: 'https://via.placeholder.com/300x400/3b82f6/ffffff?text=Shirt+1', type: 'top' },
    { id: 'sweater-1', name: 'Cozy Sweater', image: 'https://via.placeholder.com/300x400/3b82f6/ffffff?text=Sweater+1', type: 'top' }
  ],
  bottom: [
    { id: 'jeans-1', name: 'Slim Fit Jeans', image: 'https://via.placeholder.com/300x400/10b981/ffffff?text=Jeans+1', type: 'bottom' },
    { id: 'pants-1', name: 'Chino Pants', image: 'https://via.placeholder.com/300x400/10b981/ffffff?text=Pants+1', type: 'bottom' },
    { id: 'shorts-1', name: 'Casual Shorts', image: 'https://via.placeholder.com/300x400/10b981/ffffff?text=Shorts+1', type: 'bottom' }
  ],
  dress: [
    { id: 'dress-1', name: 'Summer Dress', image: 'https://via.placeholder.com/300x400/ec4899/ffffff?text=Dress+1', type: 'dress' },
    { id: 'dress-2', name: 'Evening Gown', image: 'https://via.placeholder.com/300x400/ec4899/ffffff?text=Dress+2', type: 'dress' },
    { id: 'dress-3', name: 'Casual Dress', image: 'https://via.placeholder.com/300x400/ec4899/ffffff?text=Dress+3', type: 'dress' }
  ],
  accessory: [
    { id: 'glasses-1', name: 'Sunglasses', image: 'https://via.placeholder.com/300x400/6b7280/ffffff?text=Glasses+1', type: 'accessory' },
    { id: 'hat-1', name: 'Baseball Cap', image: 'https://via.placeholder.com/300x400/6b7280/ffffff?text=Hat+1', type: 'accessory' },
    { id: 'scarf-1', name: 'Winter Scarf', image: 'https://via.placeholder.com/300x400/6b7280/ffffff?text=Scarf+1', type: 'accessory' }
  ]
};

// Initialize the application
async function init() {
  // Initialize event listeners
  setupEventListeners();
  
  try {
    // Load the BodyPix model for body segmentation
    state.bodyPixNet = await bodyPix.load({
      architecture: 'MobileNetV1',
      outputStride: 16,
      multiplier: 0.75,
      quantBytes: 2
    });
    
    console.log('BodyPix model loaded successfully');
  } catch (error) {
    console.error('Error loading BodyPix model:', error);
    showToast('Error: Could not load the AI model. Please refresh the page.', 'error');
  }
}

// Set up all event listeners
function setupEventListeners() {
  // File upload handling
  elements.dropZone.addEventListener('click', () => elements.imageInput.click());
  elements.imageInput.addEventListener('change', handleFileSelect);
  
  // Drag and drop handling
  elements.dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    elements.dropZone.classList.add('drag-over');
  });
  
  elements.dropZone.addEventListener('dragleave', () => {
    elements.dropZone.classList.remove('drag-over');
  });
  
  elements.dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    elements.dropZone.classList.remove('drag-over');
    
    if (e.dataTransfer.files.length) {
      elements.imageInput.files = e.dataTransfer.files;
      handleFileSelect({ target: elements.imageInput });
    }
  });
  
  // Camera handling
  elements.openCamera.addEventListener('click', openCamera);
  
  // Garment type selection
  elements.garmentOptions.forEach(option => {
    option.addEventListener('click', () => handleGarmentTypeSelect(option.dataset.type));
  });
  
  // Action buttons
  elements.tryOnBtn.addEventListener('click', handleTryOn);
  elements.resetBtn.addEventListener('click', resetPreview);
  elements.downloadBtn.addEventListener('click', downloadResult);
}

// Handle file selection
async function handleFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  if (!file.type.match('image.*')) {
    showToast('Please select an image file', 'error');
    return;
  }
  
  try {
    const imageUrl = URL.createObjectURL(file);
    await loadUserImage(imageUrl);
    showToast('Image loaded successfully!', 'success');
  } catch (error) {
    console.error('Error loading image:', error);
    showToast('Error loading image. Please try another one.', 'error');
  }
}

// Load user image to preview
async function loadUserImage(imageUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      // Resize image if it's too large
      const maxDimension = 1024;
      let width = img.width;
      let height = img.height;
      
      if (width > height && width > maxDimension) {
        height = (height / width) * maxDimension;
        width = maxDimension;
      } else if (height > maxDimension) {
        width = (width / height) * maxDimension;
        height = maxDimension;
      }
      
      // Set canvas dimensions
      elements.previewCanvas.width = width;
      elements.previewCanvas.height = height;
      
      // Draw image to canvas
      elements.previewCtx.drawImage(img, 0, 0, width, height);
      
      // Update state
      state.userImage = {
        url: imageUrl,
        width,
        height,
        element: img
      };
      
      // Show the canvas and hide the placeholder
      elements.previewImage.classList.add('hidden');
      elements.previewCanvas.classList.remove('hidden');
      
      // Enable garment selection
      enableGarmentSelection();
      
      resolve();
    };
    
    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };
    
    img.src = imageUrl;
  });
}

// Open camera for taking a photo
async function openCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ 
      video: { 
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user' 
      } 
    });
    
    elements.video.srcObject = stream;
    elements.video.play();
    
    // Show video in preview container
    elements.previewContainer.innerHTML = '';
    const videoElement = elements.video.cloneNode();
    videoElement.className = 'w-full h-full object-cover';
    elements.previewContainer.appendChild(videoElement);
    
    // Add capture button
    const captureBtn = document.createElement('button');
    captureBtn.className = 'absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white rounded-full p-3 shadow-lg';
    captureBtn.innerHTML = '<i class="fas fa-camera text-2xl text-gray-800"></i>';
    captureBtn.onclick = captureFromCamera;
    elements.previewContainer.appendChild(captureBtn);
    
    // Update UI
    elements.previewImage.classList.add('hidden');
    elements.previewCanvas.classList.add('hidden');
    
  } catch (error) {
    console.error('Error accessing camera:', error);
    showToast('Could not access the camera. Please check your permissions.', 'error');
  }
}

// Capture photo from camera
async function captureFromCamera() {
  const video = elements.video;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext('2d');
  
  // Draw video frame to canvas
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  
  // Stop all video tracks
  const stream = video.srcObject;
  const tracks = stream.getTracks();
  tracks.forEach(track => track.stop());
  
  // Get image data URL and load it
  const imageUrl = canvas.toDataURL('image/png');
  await loadUserImage(imageUrl);
  
  // Clean up
  elements.previewContainer.innerHTML = '';
  elements.previewCanvas.classList.remove('hidden');
  
  showToast('Photo captured!', 'success');
}

// Handle garment type selection
function handleGarmentTypeSelect(type) {
  state.currentGarmentType = type;
  
  // Update UI
  elements.garmentOptions.forEach(option => {
    option.classList.toggle('border-blue-500', option.dataset.type === type);
  });
  
  // Load garments of the selected type
  loadGarments(type);
}

// Load garments of a specific type
function loadGarments(type) {
  const garments = GARMENTS[type] || [];
  
  // Clear previous garments
  elements.garmentGallery.innerHTML = '';
  
  if (garments.length === 0) {
    elements.garmentGallery.innerHTML = '<p class="col-span-3 text-gray-500 py-4">No garments available for this category.</p>';
    return;
  }
  
  // Add garments to the gallery
  garments.forEach(garment => {
    const garmentElement = document.createElement('div');
    garmentElement.className = 'garment-thumbnail';
    garmentElement.innerHTML = `
      <img src="${garment.image}" alt="${garment.name}" class="w-full h-24 object-cover" data-id="${garment.id}">
      <p class="text-xs mt-1 truncate px-1">${garment.name}</p>
    `;
    
    garmentElement.addEventListener('click', () => selectGarment(garment));
    elements.garmentGallery.appendChild(garmentElement);
  });
  
  // Enable try-on button if a garment is already selected
  if (state.selectedGarment && state.selectedGarment.type === type) {
    const selectedElement = Array.from(elements.garmentGallery.children).find(
      el => el.querySelector('img').dataset.id === state.selectedGarment.id
    );
    if (selectedElement) {
      selectedElement.classList.add('selected');
      elements.tryOnBtn.disabled = false;
    }
  }
}

// Select a garment
function selectGarment(garment) {
  // Update selected garment
  state.selectedGarment = garment;
  
  // Update UI
  const thumbnails = elements.garmentGallery.querySelectorAll('.garment-thumbnail');
  thumbnails.forEach(thumb => {
    const img = thumb.querySelector('img');
    thumb.classList.toggle('selected', img.dataset.id === garment.id);
  });
  
  // Enable try-on button
  elements.tryOnBtn.disabled = false;
  
  showToast(`${garment.name} selected`, 'info');
}

// Enable garment selection after image is loaded
function enableGarmentSelection() {
  elements.garmentOptions.forEach(option => {
    option.classList.remove('opacity-50', 'cursor-not-allowed');
    option.classList.add('cursor-pointer');
  });
  
  // Select first garment type by default
  if (!state.currentGarmentType) {
    handleGarmentTypeSelect('top');
  }
}

// Handle try-on button click
async function handleTryOn() {
  if (!state.userImage || !state.selectedGarment) {
    showToast('Please select an image and a garment first', 'error');
    return;
  }
  
  try {
    setLoading(true);
    
    // In a real app, this would send the image to a server for processing
    // For this example, we'll simulate the try-on with a simple overlay
    
    // Load the garment image
    const garmentImg = await loadImage(state.selectedGarment.image);
    
    // Get body segmentation
    const segmentation = await state.bodyPixNet.segmentPerson(elements.previewCanvas, {
      flipHorizontal: false,
      internalResolution: 'medium',
      segmentationThreshold: 0.7
    });
    
    // Create a mask from the segmentation
    const mask = bodyPix.toMask(segmentation);
    
    // Apply the garment to the preview
    applyGarmentToPreview(garmentImg, mask);
    
    // Add to gallery
    addToGallery(elements.previewCanvas.toDataURL('image/png'));
    
    // Enable download
    elements.downloadBtn.disabled = false;
    
    showToast('Try-on completed!', 'success');
    
  } catch (error) {
    console.error('Error during try-on:', error);
    showToast('Error during try-on. Please try again.', 'error');
  } finally {
    setLoading(false);
  }
}

// Apply garment to the preview
function applyGarmentToPreview(garmentImg, mask) {
  const canvas = elements.previewCanvas;
  const ctx = elements.previewCtx;
  
  // Save the original image
  const originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  
  // Create a temporary canvas for the garment
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const tempCtx = tempCanvas.getContext('2d');
  
  // Draw the garment (resized to fit the body)
  const scale = Math.min(
    canvas.width / garmentImg.width,
    canvas.height / garmentImg.height
  ) * 0.8; // Scale down a bit
  
  const x = (canvas.width - garmentImg.width * scale) / 2;
  const y = canvas.height - garmentImg.height * scale * 0.9; // Position at lower part
  
  tempCtx.drawImage(
    garmentImg,
    0, 0, garmentImg.width, garmentImg.height,
    x, y, garmentImg.width * scale, garmentImg.height * scale
  );
  
  // Apply the mask to the garment
  if (mask) {
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = mask.width;
    maskCanvas.height = mask.height;
    const maskCtx = maskCanvas.getContext('2d');
    
    // Convert the mask data to an image
    const maskImageData = new ImageData(
      new Uint8ClampedArray(mask.data.buffer),
      mask.width,
      mask.height
    );
    
    maskCtx.putImageData(maskImageData, 0, 0);
    
    // Apply the mask to the garment
    tempCtx.globalCompositeOperation = 'destination-in';
    tempCtx.drawImage(maskCanvas, 0, 0, canvas.width, canvas.height);
    tempCtx.globalCompositeOperation = 'source-over';
  }
  
  // Draw the original image
  ctx.putImageData(originalImageData, 0, 0);
  
  // Draw the garment on top
  ctx.drawImage(tempCanvas, 0, 0);
}

// Add result to gallery
function addToGallery(imageUrl) {
  const id = `tryon-${Date.now()}`;
  const galleryItem = document.createElement('div');
  galleryItem.className = 'gallery-item';
  galleryItem.innerHTML = `
    <img src="${imageUrl}" alt="Try-on result">
    <button class="delete-btn" data-id="${id}" title="Remove">
      <i class="fas fa-times"></i>
    </button>
  `;
  
  // Add delete functionality
  const deleteBtn = galleryItem.querySelector('.delete-btn');
  deleteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    galleryItem.remove();
    
    // If no items left, show placeholder
    if (elements.gallery.children.length === 1) { // 1 because we have a placeholder
      elements.gallery.innerHTML = `
        <div class="text-center text-gray-500 py-8">
          <i class="fas fa-images text-4xl mb-2"></i>
          <p>Your try-ons will appear here</p>
        </div>
      `;
    }
  });
  
  // Remove placeholder if it exists
  const placeholder = elements.gallery.querySelector('.text-gray-500');
  if (placeholder) {
    elements.gallery.innerHTML = '';
  }
  
  // Add to gallery
  elements.gallery.prepend(galleryItem);
  
  // Add to state
  state.tryOnResults.unshift({
    id,
    imageUrl,
    timestamp: new Date()
  });
}

// Reset preview
function resetPreview() {
  if (state.userImage) {
    // Redraw the original image
    elements.previewCtx.drawImage(
      state.userImage.element,
      0, 0, state.userImage.width, state.userImage.height
    );
  } else {
    // Clear the canvas
    elements.previewCtx.clearRect(0, 0, elements.previewCanvas.width, elements.previewCanvas.height);
  }
  
  // Disable download button
  elements.downloadBtn.disabled = true;
}

// Download the result
function downloadResult() {
  const link = document.createElement('a');
  link.download = `tryon-${new Date().toISOString().slice(0, 10)}.png`;
  link.href = elements.previewCanvas.toDataURL('image/png');
  link.click();
}

// Helper function to load an image
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

// Show toast notification
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  // Trigger reflow
  toast.offsetHeight;
  
  // Show toast
  toast.classList.add('show');
  
  // Hide after 3 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// Set loading state
function setLoading(isLoading) {
  state.isProcessing = isLoading;
  
  if (isLoading) {
    elements.loadingOverlay.classList.remove('hidden');
    elements.tryOnBtn.classList.add('btn-loading');
    elements.tryOnBtn.disabled = true;
  } else {
    elements.loadingOverlay.classList.add('hidden');
    elements.tryOnBtn.classList.remove('btn-loading');
    elements.tryOnBtn.disabled = false;
  }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', init);

 const L = lm[33];
 const R = lm[263];
 const N = lm[168];

 const lx=L.x*640, ly=L.y*480;
 const rx=R.x*640, ry=R.y*480;
 const nx=N.x*640, ny=N.y*480;

 const d = Math.hypot(rx-lx, ry-ly);
 const ang = Math.atan2(ry-ly,rx-lx);

 const img = new Image();
 img.src="glasses.png";

 const w = d*1.6;
 const h = w*0.4;

 ctx.save();
 ctx.translate(nx,ny);
 ctx.rotate(ang);
 ctx.drawImage(img,-w/2,-h/2,w,h);
 ctx.restore();