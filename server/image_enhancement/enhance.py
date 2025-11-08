from rembg import remove
import cv2
import numpy as np
from PIL import Image
import os
from pathlib import Path

def remove_background(image_path, output_path):
    """Remove background from image using rembg."""
    input_image = Image.open(image_path)
    output_image = remove(input_image)
    output_image.save(output_path)
    return output_path

def enhance_image(image_path):
    """Professional image enhancement with background blur."""
    # Check if file exists
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"Image file not found: {image_path}")
    
    img = cv2.imread(str(image_path))
    if img is None:
        raise ValueError(f"Could not read image file: {image_path}. File may be corrupted or in unsupported format.")
    
    h, w = img.shape[:2]
    
    # Create subject mask using edge detection and morphology
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 50, 150)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mask = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, kernel)
    mask = cv2.dilate(mask, kernel, iterations=2)
    
    # Find largest contour (main subject)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if contours:
        largest_contour = max(contours, key=cv2.contourArea)
        subject_mask = np.zeros_like(gray)
        cv2.fillPoly(subject_mask, [largest_contour], 255)
        subject_mask = cv2.GaussianBlur(subject_mask, (5, 5), 0)
    else:
        # Fallback: center focus
        subject_mask = np.zeros_like(gray)
        center_x, center_y = w // 2, h // 2
        cv2.circle(subject_mask, (center_x, center_y), min(w, h) // 3, 255, -1)
        subject_mask = cv2.GaussianBlur(subject_mask, (50, 50), 0)
    
    # Normalize mask
    subject_mask = subject_mask.astype(np.float32) / 255.0
    
    # Create blurred background
    bg_blur = cv2.GaussianBlur(img, (21, 21), 0)
    
    # Enhance the subject area
    enhanced = img.copy()
    
    # Clean HD Enhancement
    # Gentle noise reduction
    enhanced = cv2.bilateralFilter(enhanced, 9, 50, 50)
    
    # Smooth contrast enhancement
    lab = cv2.cvtColor(enhanced, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))
    l = clahe.apply(l)
    enhanced = cv2.cvtColor(cv2.merge([l, a, b]), cv2.COLOR_LAB2BGR)
    
    # Gentle sharpening without artifacts
    gaussian = cv2.GaussianBlur(enhanced, (0, 0), 1.0)
    enhanced = cv2.addWeighted(enhanced, 1.4, gaussian, -0.4, 0)
    
    # Natural color enhancement
    hsv = cv2.cvtColor(enhanced, cv2.COLOR_BGR2HSV)
    hsv[:, :, 1] = cv2.multiply(hsv[:, :, 1], 1.2)
    enhanced = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)
    
    # Subtle brightness boost
    enhanced = cv2.convertScaleAbs(enhanced, alpha=1.02, beta=3)
    
    # Composite: sharp subject + blurred background
    result = np.zeros_like(img, dtype=np.float32)
    for c in range(3):
        result[:, :, c] = (enhanced[:, :, c] * subject_mask + 
                          bg_blur[:, :, c] * (1 - subject_mask))
    
    return result.astype(np.uint8)

def apply_denoise(image):
    """Gentle noise reduction."""
    return cv2.medianBlur(image, 3)

def apply_sharpening(image):
    """Subtle sharpening without artifacts."""
    blurred = cv2.GaussianBlur(image, (0, 0), 1.0)
    return cv2.addWeighted(image, 1.2, blurred, -0.2, 0)

def process_image(input_path, output_dir):
    """Full pipeline: enhance image with background blur."""
    try:
        # Create output directory if it doesn't exist
        Path(output_dir).mkdir(parents=True, exist_ok=True)
        
        # Generate output paths
        filename = Path(input_path).stem
        final_path = Path(output_dir) / f"{filename}_enhanced.png"
        
        # Enhance image directly
        enhanced = enhance_image(input_path)
        
        # Save enhanced image
        success = cv2.imwrite(str(final_path), enhanced)
        if not success:
            raise RuntimeError(f"Failed to save enhanced image to: {final_path}")
        
        return {
            'enhanced': str(final_path)
        }
    except Exception as e:
        return {
            'error': str(e),
            'input_path': input_path,
            'output_dir': output_dir
        }

if __name__ == "__main__":
    # Example usage
    import sys
    if len(sys.argv) != 3:
        print(json.dumps({"error": "Usage: python enhance.py <input_image> <output_dir>"}))
        sys.exit(1)
    
    import json
    result = process_image(sys.argv[1], sys.argv[2])
    print(json.dumps(result))
    
    # Exit with error code if there was an error
    if 'error' in result:
        sys.exit(1)