const GCSStreamUploader = require('./index');
const GCSConfig = require('./config');
const fs = require('fs');
const { Readable } = require('stream');

async function runExamples() {
  try {
    // Initialize uploader with configuration
    const config = GCSConfig.getConfig();
    const uploader = new GCSStreamUploader(config);

    console.log('🚀 Starting Google Cloud Storage Stream Upload Examples');
    console.log('📁 Bucket:', config.bucketName);
    console.log('🏗️ Project:', config.projectId);
    console.log('');

    // Check bucket access
    console.log('🔍 Checking bucket access...');
    const hasAccess = await uploader.checkBucketAccess();
    if (!hasAccess) {
      console.error('❌ Cannot access bucket. Please check your credentials and bucket name.');
      return;
    }
    console.log('✅ Bucket access confirmed');
    console.log('');

    // Example 1: Upload from file path
    console.log('📄 Example 1: Upload from file path');
    try {
      // Create a sample file if it doesn't exist
      const sampleFilePath = './sample.txt';
      if (!fs.existsSync(sampleFilePath)) {
        fs.writeFileSync(sampleFilePath, 'Hello from Node.js stream upload!\nThis is a sample file for testing.');
      }

      const result1 = await uploader.uploadStream(
        sampleFilePath,
        'uploads/sample-from-file.txt',
        {
          contentType: 'text/plain',
          metadata: {
            uploadMethod: 'file-path',
            timestamp: new Date().toISOString()
          }
        }
      );
      console.log('✅ Upload successful:', result1.fileName);
      console.log('📊 File size:', result1.size, 'bytes');
      console.log('🌐 Public URL:', result1.publicUrl);
    } catch (error) {
      console.error('❌ File upload failed:', error.message);
    }
    console.log('');

    // Example 2: Upload from Buffer
    console.log('💾 Example 2: Upload from Buffer');
    try {
      const bufferData = Buffer.from('This is data from a Buffer!\nUploaded via stream to GCS.', 'utf8');
      
      const result2 = await uploader.uploadStream(
        bufferData,
        'uploads/sample-from-buffer.txt',
        {
          contentType: 'text/plain',
          metadata: {
            uploadMethod: 'buffer',
            timestamp: new Date().toISOString()
          }
        }
      );
      console.log('✅ Buffer upload successful:', result2.fileName);
      console.log('📊 File size:', result2.size, 'bytes');
    } catch (error) {
      console.error('❌ Buffer upload failed:', error.message);
    }
    console.log('');

    // Example 3: Upload from Readable Stream
    console.log('🌊 Example 3: Upload from Readable Stream');
    try {
      const streamData = ['Line 1: Hello from stream!\n', 'Line 2: This is streamed data.\n', 'Line 3: End of stream.'];
      const readableStream = new Readable({
        read() {
          const chunk = streamData.shift();
          this.push(chunk || null);
        }
      });

      const result3 = await uploader.uploadStream(
        readableStream,
        'uploads/sample-from-stream.txt',
        {
          contentType: 'text/plain',
          predefinedAcl: 'publicRead', // Make file publicly readable
          metadata: {
            uploadMethod: 'readable-stream',
            timestamp: new Date().toISOString()
          }
        }
      );
      console.log('✅ Stream upload successful:', result3.fileName);
      console.log('📊 File size:', result3.size, 'bytes');
    } catch (error) {
      console.error('❌ Stream upload failed:', error.message);
    }
    console.log('');

    // Example 4: Multiple concurrent uploads
    console.log('🚀 Example 4: Multiple concurrent uploads');
    try {
      const uploads = [
        {
          source: Buffer.from('File 1 content', 'utf8'),
          destination: 'uploads/batch/file1.txt',
          options: { contentType: 'text/plain' }
        },
        {
          source: Buffer.from('File 2 content', 'utf8'),
          destination: 'uploads/batch/file2.txt',
          options: { contentType: 'text/plain' }
        },
        {
          source: Buffer.from('File 3 content', 'utf8'),
          destination: 'uploads/batch/file3.txt',
          options: { contentType: 'text/plain' }
        }
      ];

      const results = await uploader.uploadMultiple(uploads);
      console.log('📊 Batch upload results:');
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          console.log(`  ✅ File ${index + 1}: ${result.value.fileName} (${result.value.size} bytes)`);
        } else {
          console.log(`  ❌ File ${index + 1}: ${result.reason.message}`);
        }
      });
    } catch (error) {
      console.error('❌ Batch upload failed:', error.message);
    }
    console.log('');

    // Example 5: Create signed upload URL
    console.log('🔗 Example 5: Create signed upload URL');
    try {
      const signedUrl = await uploader.createSignedUploadUrl(
        'uploads/signed-upload-test.txt',
        {
          contentType: 'text/plain',
          expires: Date.now() + 60 * 60 * 1000 // 1 hour
        }
      );
      console.log('✅ Signed URL created (valid for 1 hour):');
      console.log('🔗', signedUrl);
      console.log('💡 Use this URL with PUT request to upload directly to GCS');
    } catch (error) {
      console.error('❌ Signed URL creation failed:', error.message);
    }
    console.log('');

    // Example 6: List uploaded files
    console.log('📋 Example 6: List uploaded files');
    try {
      const files = await uploader.listFiles({ prefix: 'uploads/', maxResults: 10 });
      console.log('📁 Files in bucket (uploads/ prefix):');
      files.forEach(file => {
        console.log(`  📄 ${file.name} (${file.size} bytes, ${file.contentType})`);
      });
    } catch (error) {
      console.error('❌ File listing failed:', error.message);
    }
    console.log('');

    console.log('🎉 All examples completed!');
    console.log('');
    console.log('💡 Tips:');
    console.log('  - Use streams for large files to avoid memory issues');
    console.log('  - Set appropriate content types for better file handling');
    console.log('  - Use resumable uploads (default) for reliability');
    console.log('  - Consider using signed URLs for client-side uploads');

  } catch (error) {
    console.error('❌ Example execution failed:', error.message);
    console.error('🔧 Make sure you have:');
    console.error('  1. Created a .env file with your GCS configuration');
    console.error('  2. Set up authentication (service account key or default credentials)');
    console.error('  3. Ensured the bucket exists and you have write permissions');
  }
}

// Run examples if this file is executed directly
if (require.main === module) {
  runExamples();
}

module.exports = { runExamples };