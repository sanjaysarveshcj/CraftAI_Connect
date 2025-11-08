import { useState, useRef } from "react";
import { Upload, X, Loader } from "lucide-react";

interface ImageUploadProps {
  productId: string;
  initialImages: string[];
  onImagesChange: (images: string[]) => void;
}

export function ImageUpload({ productId, initialImages, onImagesChange }: ImageUploadProps) {
  const [images, setImages] = useState<string[]>(initialImages);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        await uploadImage(file);
      }
    } catch (error) {
      console.error("Error uploading images:", error);
      alert("Failed to upload images. Please try again.");
    } finally {
      setUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const uploadImage = async (file: File) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onloadend = async () => {
        try {
          const base64Image = reader.result as string;
          
          const response = await fetch("http://localhost:5001/api/upload-image", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              imageData: base64Image,
              productId: productId,
              fileName: `image_${productId}_${Date.now()}_${file.name}`
            }),
          });

          if (response.ok) {
            const data = await response.json();
            const backendImageUrl = `http://localhost:5001${data.imageUrl}`;
            
            const newImages = [...images, backendImageUrl];
            setImages(newImages);
            onImagesChange(newImages);
            resolve(data);
          } else {
            reject(new Error("Failed to upload image to server"));
          }
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    const newImages = images.filter((_, i) => i !== index);
    setImages(newImages);
    onImagesChange(newImages);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const files = event.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect({ target: { files } } as any);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  return (
    <div>
      <label className="block text-sm font-medium text-amber-900 mb-2">
        Product Images *
      </label>
      
      <div
        className="border-2 border-dashed border-amber-300 rounded-lg p-6 text-center cursor-pointer hover:border-amber-400 transition-colors"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />
        
        <Upload className="w-8 h-8 text-amber-500 mx-auto mb-2" />
        <p className="text-amber-700 font-medium">
          Click to upload or drag and drop
        </p>
        <p className="text-sm text-amber-600">
          PNG, JPG, JPEG up to 10MB each
        </p>
      </div>

      {uploading && (
        <div className="mt-4 p-4 bg-blue-50 rounded-lg flex items-center gap-3 text-blue-700">
          <Loader className="w-5 h-5 animate-spin" />
          <p>Uploading images...</p>
        </div>
      )}

      {images.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-medium text-amber-900 mb-2">
            Uploaded Images ({images.length})
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {images.map((image, index) => (
              <div key={index} className="relative group">
                <img
                  src={image}
                  alt={`Product image ${index + 1}`}
                  className="w-full h-24 object-cover rounded-lg border border-amber-200"
                />
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {images.length === 0 && !uploading && (
        <div className="mt-4 p-4 bg-amber-50 rounded-lg text-center">
          <p className="text-amber-700 text-sm">
            No images uploaded yet. Please upload at least one product image.
          </p>
        </div>
      )}
    </div>
  );
}