import React, { useRef, useState } from 'react';
import { Button } from '../Button';
import './ImageUpload.css';

interface ImageUploadProps {
    onImageSelect: (imageData: string) => void;
    currentImage?: string;
    maxSize?: number; // in bytes, default 1MB
    className?: string;
}

export const ImageUpload: React.FC<ImageUploadProps> = ({
    onImageSelect,
    currentImage,
    maxSize = 1024 * 1024, // 1MB default
    className = ''
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [error, setError] = useState<string>('');
    const [isLoading, setIsLoading] = useState(false);

    const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setError('');
        setIsLoading(true);

        // Validate file type
        if (!file.type.startsWith('image/')) {
            setError('Please select an image file');
            setIsLoading(false);
            return;
        }

        // Validate file size
        if (file.size > maxSize) {
            setError(`Image size must be less than ${Math.round(maxSize / 1024)}KB`);
            setIsLoading(false);
            return;
        }

        // Read and resize the image
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                // Create canvas to resize image to 30x30
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                if (!ctx) {
                    setError('Failed to process image');
                    setIsLoading(false);
                    return;
                }

                canvas.width = 30;
                canvas.height = 30;

                // Draw image scaled to 30x30
                ctx.drawImage(img, 0, 0, 30, 30);

                // Convert to base64
                const resizedImageData = canvas.toDataURL('image/png');
                onImageSelect(resizedImageData);
                setIsLoading(false);
            };

            img.onerror = () => {
                setError('Failed to load image');
                setIsLoading(false);
            };

            img.src = e.target?.result as string;
        };

        reader.onerror = () => {
            setError('Failed to read file');
            setIsLoading(false);
        };

        reader.readAsDataURL(file);
    };

    const handleRemoveImage = () => {
        onImageSelect('');
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleClick = () => {
        fileInputRef.current?.click();
    };

    return (
        <div className={`image-upload ${className}`}>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                style={{ display: 'none' }}
            />

            <div className="image-upload-area">
                {currentImage ? (
                    <div className="image-preview">
                        <img
                            src={currentImage}
                            alt="Item preview"
                            width="30"
                            height="30"
                            className="preview-image"
                        />
                        <div className="image-actions">
                            <Button
                                variant="secondary"
                                size="small"
                                onClick={handleClick}
                                disabled={isLoading}
                            >
                                Change
                            </Button>
                            <Button
                                variant="danger"
                                size="small"
                                onClick={handleRemoveImage}
                                disabled={isLoading}
                            >
                                Remove
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="image-placeholder" onClick={handleClick}>
                        <div className="placeholder-content">
                            {isLoading ? (
                                <span>Processing...</span>
                            ) : (
                                <>
                                    <span className="upload-icon">📷</span>
                                    <span>Click to upload image</span>
                                    <span className="upload-hint">30x30px, max {Math.round(maxSize / 1024)}KB</span>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {error && (
                <div className="image-upload-error">
                    {error}
                </div>
            )}
        </div>
    );
};
