import { v2 as cloudinary } from 'cloudinary'
import fs from 'fs'

cloudinary.config({ 
  cloud_name: process.env.CLOUDINARY_NAME, 
  api_key: process.env.CLOUDINARY_API_KEY, 
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const uploadCloudinary = async (localFile, resourceType = 'auto') => {
    try{
        if(!localFile) return null ; 
    const response = await cloudinary.uploader.upload(localFile , {resource_type : resourceType});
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