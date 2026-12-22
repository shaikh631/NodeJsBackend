import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { User } from "../models/user.model.js";
import jwt from "jsonwebtoken";

export const VerifyJWT = asyncHandler(async (req , res , next) => {
    const token = req.cookies?.accesstoken || req.header("Authorization")?.replace("Bearer " ,"")

    if(!token){
        throw new ApiError(401 , "UnAuthorized Token")
    }

    let decodedtoken;
    try {
        decodedtoken = jwt.verify(token , process.env.ACCESS_TOKEN_SECRET)
    } catch {
        throw new ApiError(401 , "Invalid Access Token")
    }

    const user = await User.findById(decodedtoken?._id).select("-password -refreshToken")

    if(!user){
        throw new ApiError(401 , "Invalid Access Token ")
    }

    req.user = user ;
    next();
}) 

export const OptionalJWT = asyncHandler(async (req, res, next) => {
    const token = req.cookies?.accesstoken || req.header("Authorization")?.replace("Bearer ", "");
    if (!token) {
        return next();
    }

    let decodedToken;
    try {
        decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch {
        throw new ApiError(401, "Invalid access token");
    }

    const user = await User.findById(decodedToken?._id).select("-password -refreshToken");
    if (!user) {
        throw new ApiError(401, "Invalid access token");
    }
    req.user = user;

    next();
});