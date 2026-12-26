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

const deleteCloudinaryAsset = async (publicId, resourceType) => {
    if (!publicId) throw new Error("Cloudinary public ID is required");
    return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
};

const getCloudinaryPublicId = (assetUrl, resourceType) => {
    if (typeof assetUrl !== "string" || !assetUrl) return null;

    let url;
    try {
        url = new URL(assetUrl);
    } catch {
        return null;
    }

    if (url.hostname !== "res.cloudinary.com") return null;
    const segments = url.pathname.split("/").filter(Boolean);
    if (process.env.CLOUDINARY_NAME && segments[0] !== process.env.CLOUDINARY_NAME) return null;

    const resourceIndex = segments.findIndex(
        (segment, index) => segment === resourceType && segments[index + 1] === "upload"
    );
    if (resourceIndex < 0) return null;

    const uploadIndex = resourceIndex + 1;
    const versionIndex = segments.findIndex(
        (segment, index) => index > uploadIndex && /^v\d+$/.test(segment)
    );
    if (versionIndex < 0 || versionIndex === segments.length - 1) return null;

    const publicIdSegments = segments.slice(versionIndex + 1);
    const lastSegment = publicIdSegments.at(-1).replace(/\.[^/.]+$/, "");
    if (!lastSegment) return null;
    publicIdSegments[publicIdSegments.length - 1] = lastSegment;

    return publicIdSegments.join("/");
};
 
export { deleteCloudinaryAsset, getCloudinaryPublicId, uploadCloudinary };