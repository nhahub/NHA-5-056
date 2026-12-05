'use client';

import { useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Upload, FileCheck, X, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { uploadDocument } from '@/lib/api/documents';

/**
 * Document Upload Field Component
 * Handles file selection, preview, upload progress, and R2 upload integration
 * 
 * Props:
 * - label: Field label
 * - value: Current document URL or file reference
 * - onChange: Callback when upload completes with document data
 * - acceptedTypes: Array of MIME types (default: images and PDF)
 * - maxSizeMB: Maximum file size in MB (default: 5)
 * - documentType: Type of document being uploaded
 * - error: Error message to display
 * - disabled: Whether upload is disabled
 */
export function DocumentUploadField({
  label,
  value,
  onChange,
  acceptedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  maxSizeMB = 5,
  documentType,
  error,
  disabled = false,
}) {
  const t = useTranslations('patient.verification');
  const fileInputRef = useRef(null);
  
  const [uploadState, setUploadState] = useState('idle'); // idle | uploading | success | error
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState(value || null);

  // Handle file selection
  const handleFileSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!acceptedTypes.includes(file.type)) {
      setUploadError(t('upload.errors.invalidType'));
      return;
    }

    // Validate file size
    const fileSizeMB = file.size / (1024 * 1024);
    if (fileSizeMB > maxSizeMB) {
      setUploadError(t('upload.errors.tooLarge', { max: maxSizeMB }));
      return;
    }

    setSelectedFile(file);
    setUploadError(null);
    setUploadState('idle');

    // Create preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    } else {
      setPreview(null);
    }
  };

  // Handle upload to R2
  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      setUploadState('uploading');
      setUploadProgress(0);
      setUploadError(null);

      // Upload using API client with progress tracking
      const document = await uploadDocument(selectedFile, {
        documentType: documentType || 'identity_document',
        onProgress: (percent) => {
          setUploadProgress(percent);
        },
      });

      setUploadState('success');
      
      // Pass document data to parent
      onChange({
        documentId: document.documentId,
        storageKey: document.storageKey,
        fileName: document.originalFileName,
        mimeType: document.mimeType,
        fileSize: document.fileSize,
      });

    } catch (err) {
      console.error('Upload error:', err);
      setUploadState('error');
      setUploadError(err.message || t('upload.errors.uploadFailed'));
    }
  };

  // Handle removing selected file
  const handleRemove = () => {
    setSelectedFile(null);
    setPreview(value || null);
    setUploadState('idle');
    setUploadProgress(0);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const hasFile = selectedFile || value;
  const isUploading = uploadState === 'uploading';
  const isSuccess = uploadState === 'success';

  return (
    <div className="space-y-3">
      {/* Label */}
      <label className={cn('block text-sm font-semibold', tokens.text)}>
        {label}
      </label>

      {/* Upload Area */}
      <div
        className={cn(
          'relative rounded-xl border-2 border-dashed p-6 transition-colors',
          disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-brand',
          error ? 'border-red-300' : 'border-gray-300',
          hasFile && 'border-solid',
        )}
        onClick={() => !disabled && !hasFile && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={acceptedTypes.join(',')}
          onChange={handleFileSelect}
          disabled={disabled}
          className="sr-only"
        />

        {/* Preview or Upload Prompt */}
        {preview && selectedFile ? (
          <div className="space-y-3">
            {/* Image Preview */}
            {selectedFile.type.startsWith('image/') && (
              <div className="flex justify-center">
                <img
                  src={preview}
                  alt="Document preview"
                  className="max-h-48 rounded-lg object-contain"
                />
              </div>
            )}

            {/* File Info */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileCheck className="size-5 shrink-0 text-brand" />
                <div className="min-w-0">
                  <p className={cn('text-sm font-medium truncate', tokens.text)}>
                    {selectedFile.name}
                  </p>
                  <p className={cn('text-xs', tokens.textMuted)}>
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              
              {!isUploading && !isSuccess && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove();
                  }}
                  disabled={disabled}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>

            {/* Upload Progress */}
            {isUploading && (
              <div className="space-y-2">
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full transition-all duration-300 bg-brand"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className={cn('text-xs text-center', tokens.textMuted)}>
                  {t('upload.uploading')} {uploadProgress}%
                </p>
              </div>
            )}

            {/* Upload Success */}
            {isSuccess && (
              <Alert tone="success" className="text-sm">
                {t('upload.success')}
              </Alert>
            )}

            {/* Upload Button */}
            {!isUploading && !isSuccess && (
              <Button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleUpload();
                }}
                disabled={disabled}
                className="w-full"
              >
                <Upload className="size-4 mr-2" />
                {t('upload.uploadButton')}
              </Button>
            )}
          </div>
        ) : value ? (
          // Existing uploaded document
          <div className="flex items-center justify-center gap-2">
            <FileCheck className="size-5 text-green-600" />
            <span className={cn('text-sm font-medium', tokens.text)}>
              {t('upload.documentUploaded')}
            </span>
          </div>
        ) : (
          // Upload Prompt
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="rounded-full bg-brand/10 p-3">
              <Upload className="size-6 text-brand" />
            </div>
            <div>
              <p className={cn('text-sm font-semibold', tokens.text)}>
                {t('upload.selectFile')}
              </p>
              <p className={cn('text-xs mt-1', tokens.textMuted)}>
                {t('upload.acceptedTypes')} • {t('upload.maxSize', { max: maxSizeMB })}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Error Messages */}
      {(error || uploadError) && (
        <Alert tone="error" className="text-sm">
          <AlertCircle className="size-4 mr-2" />
          {error || uploadError}
        </Alert>
      )}
    </div>
  );
}
