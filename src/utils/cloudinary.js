import { v2 as cloudinary } from 'cloudinary'
import fs from 'fs'

cloudinary.config({ 
  cloud_name: process.env.CLOUDINARY_NAME, 
  api_key: process.env.CLOUDINARY_API_KEY, 
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const CLOUDINARY_SINGLE_REQUEST_LIMIT_BYTES = 100_000_000;

const uploadCloudinary = async (localFile, resourceType = 'auto') => {
    try{
        if(!localFile) return null ; 
        const { size } = await fs.promises.stat(localFile);
        const uploadOptions = { resource_type: resourceType };
        const response = size > CLOUDINARY_SINGLE_REQUEST_LIMIT_BYTES
            ? await new Promise((resolve, reject) => {
                cloudinary.uploader.upload_large(localFile, uploadOptions, (error, result) => {
                    if (error) {
                        reject(error);
                        return;
                    }
                    resolve(result);
                });
            })
            : await cloudinary.uploader.upload(localFile, uploadOptions);
        // console.log(`File is Upload on Cloudinary, ${response.url}`)
        fs.unlinkSync(localFile);
        return response ; 
    }
    catch(error){
        if (fs.existsSync(localFile)) fs.unlinkSync(localFile);
        console.error("Error uploading to Cloudinary:", error);
        throw error;
    }
}
 
export { uploadCloudinary };