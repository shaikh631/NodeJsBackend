import {asyncHandler} from "../utils/asyncHandler.js"; 
import { User } from '../models/user.model.js';
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { uploadCloudinary } from "../utils/cloudinary.js";
import { Post } from "../models/post.model.js";
import { Subscription } from "../models/subscription.model.js";
import { addPostEngagement } from "../utils/post-engagement.js";
import { getPagination, getPaginationMetadata } from "../utils/pagination.js";
import { getAuthCookieOptions } from "../utils/auth-cookie-options.js";
import jwt from "jsonwebtoken";

const authCookieOptions = getAuthCookieOptions();

const generateAccessAndRefreshTokens = async (userId) => {
    try {
        const user = await User.findById(userId);
        const RefreshToken = user.generateRefreshToken();
        const AccessToken = user.generateAccessToken();

        user.refreshToken = RefreshToken ;

        await user.save({ validateBeforeSave: false })

        return {RefreshToken , AccessToken}

    } catch (error) {
        throw new ApiError(500 , "Something went wrong while creating Refresh and Access token")
    }
}
 
const resgisterUser = asyncHandler(async (req , res , next) => {
    // res.status(200).json({
    //     success : true , 
    //     message : "User Register Successfully"
    // })

    const {fullName , email , password , username} = req.body ?? {}
    // if(!fullName || !email || !password || !username){
    //     return res.status(400).json({
    //         success : false , 
    //         message : "All Fields are Required"
    //     })
    // }
    if (
        [fullName, email, username, password].some((field) => !field?.trim())
    ) {
        throw new ApiError(400, "All fields are required")
    }

    const existingUser = await User.findOne({ $or : [ { email } , { username } ]});
    if(existingUser){
        throw new ApiError(409 , "Email or username is already registered")
    }

    const avatarLocalPath = req.files?.avatar?.[0]?.path;
    let coverImageLocalPath;
    if (req.files && Array.isArray(req.files.coverImage) && req.files.coverImage.length > 0) {
        coverImageLocalPath = req.files.coverImage[0].path
    }

    if(!avatarLocalPath){
        throw new ApiError(400 , 'Avatar file is required')
    }

    const avatar = await uploadCloudinary(avatarLocalPath, "image");
    const coverImage = coverImageLocalPath
        ? await uploadCloudinary(coverImageLocalPath, "image")
        : null;

    if(!avatar){
        throw new ApiError(500 , 'Avatar upload failed')
    }

    if(coverImageLocalPath && !coverImage){
        throw new ApiError(500 , 'Cover image upload failed')
    }

    const user = await User.create({
        fullName , 
        avatar : avatar.secure_url || avatar.url,
        password , 
        email , 
        username : username.toLowerCase() , 
        coverImage : coverImage?.secure_url || coverImage?.url || ""

    })
    const createdUser = await User.findById(user._id).select("-password -refreshToken ") 

    if(!createdUser){
        throw new ApiError(500 , "Something Went Wrong while creating User")
    }
    return res.status(201).json(
        new ApiResponse(201 , createdUser , "User Created Successfully")
    )

})

const loginUser = asyncHandler(async (req , res , next) => {
    // req -> body
    // user and email in data
    // if password valid
    // Tocken Generate 


    const {email , password , username } = req.body ?? {}

    if(!username && !email || !password){
        throw new ApiError(400 , "Username or email and password are required")
    }
    const user = await User.findOne({$or :[{username} , {email}]});

    if(!user){
        throw new ApiError(401 , "User is not Found...")
    }
    
    const isPasswordValid =  await user.isPasswordCorrect(password);
    if(!isPasswordValid){
        throw new ApiError(401 , "Invalid User Password")
    }

    const {AccessToken , RefreshToken} = await generateAccessAndRefreshTokens(user._id)
    const loggedInUser = await User.findById(user._id).select("-password -refreshToken")
    
   return res.status(200)
    .cookie("accesstoken" , AccessToken, authCookieOptions)
    .cookie("refreshtoken" , RefreshToken, authCookieOptions)
    .json(new ApiResponse(200 , {user : loggedInUser , AccessToken , RefreshToken} , "Successfully login"));

})

const logout = asyncHandler(async (req , res ) => {
   await User.findByIdAndUpdate(
        req.user._id, 
        {
            $unset :{refreshToken : 1}
        },
        {
             new : true
        }
    )

    return res.status(200)
    .clearCookie("accesstoken" , authCookieOptions)
    .clearCookie("refreshtoken" , authCookieOptions)
    .json(new ApiResponse(200 , {},'User logout'))
})

const refreshAccessToken = asyncHandler(async (req , res ) => {
    const incomingRefreshToken = req.cookies?.refreshtoken || req.body?.refreshToken;

   if(!incomingRefreshToken){
    throw new ApiError( 401 ,"unauthorized request")
   }

    let decodedToken;
    try {
        decodedToken = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);
    } catch {
        throw new ApiError(401, "Invalid refresh token");
    }

   const user = await User.findById(decodedToken?._id)

   if(!user){
    throw new ApiError(401 , "Invalid Refresh Token")
   }

    if(incomingRefreshToken !== user?.refreshToken){
    throw new ApiError(401 , "Refresh Token is Expired or Used")
   }

   const AccessToken = user.generateAccessToken();
   const RefreshToken = user.generateRefreshToken();
   const rotatedUser = await User.findOneAndUpdate(
        { _id: user._id, refreshToken: incomingRefreshToken },
        { $set: { refreshToken: RefreshToken } },
        { new: true }
   );

   if (!rotatedUser) {
    throw new ApiError(401, "Refresh Token is Expired or Used");
   }

    return res.status(200)
    .cookie("accesstoken" , AccessToken , authCookieOptions)
    .cookie("refreshtoken" , RefreshToken , authCookieOptions)
    .json(new ApiResponse(200 , { AccessToken, RefreshToken }, "Access token refreshed"))

})

const changeCurrentPassword = asyncHandler(async(req , res) => {

    const {OldPassword , NewPassword , ConfirmPassword } = req.body

    if(!OldPassword || !NewPassword || !ConfirmPassword){
        throw new ApiError(400 ,"All Field is Required");
    }

    const user = await User.findById(req.user?._id);

    // const isPasswordValid =  await user.isPasswordCorrect(password);
    // if(!isPasswordValid){
    //     throw new ApiError(401 , "Invalid User Password")
    // }

    const isPasswordValid = await user.isPasswordCorrect(OldPassword);
    if(!isPasswordValid){
        throw new ApiError(401 , "Password is Inavlid || Enter Valid Password")
    }

    if(NewPassword !== ConfirmPassword ){
        throw new ApiError(401 , "Check the NewPassword and ConfirmPassword");
    }

    user.password = NewPassword ; 
    await user.save({validateBeforeSave : false});

    return res.status(200)
    .json(new ApiResponse(200 , {} , "Password changed successfully"))
    
})

const getCurrentUser = asyncHandler(async (req , res) => {
    return res.status(200)
    .json(new ApiResponse(200 , req.user , "Current User fetched successfully"))
})

const UpdateAccountDetails = asyncHandler(async (req , res) => {
    const {fullName, email, bio} = req.body ?? {};
    const updates = {};

    if (fullName?.trim()) updates.fullName = fullName.trim();
    if (email?.trim()) updates.email = email.trim().toLowerCase();
    if (typeof bio === "string") updates.bio = bio.trim();

    if (Object.keys(updates).length === 0) {
        throw new ApiError(400, "At least one account field is required");
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {$set: updates},
        {new: true, runValidators: true}
    ).select("-password -refreshToken");

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return res.status(200)
        .json(new ApiResponse(200, user, "Account details updated successfully"));
})


const updateUserAvatar = asyncHandler(async(req, res) => {
    const avatarLocalPath = req.file?.path

    if (!avatarLocalPath) {
        throw new ApiError(400, "Avatar file is missing")
    }

    //TODO: delete old image - assignment

    const avatar = await uploadCloudinary(avatarLocalPath, "image")

    const avatarUrl = avatar?.secure_url || avatar?.url;
    if (!avatarUrl) {
        throw new ApiError(400, "Error while uploading on avatar")
        
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                avatar: avatarUrl
            }
        },
        {new: true}
    ).select("-password -refreshToken")

    return res
    .status(200)
    .json(
        new ApiResponse(200, user, "Avatar image updated successfully")
    )
})

const updateUserCoverImage = asyncHandler(async(req, res) => {
    const coverImageLocalPath = req.file?.path

    if (!coverImageLocalPath) {
        throw new ApiError(400, "Cover image file is missing")
    }

    //TODO: delete old image - assignment


    const coverImage = await uploadCloudinary(coverImageLocalPath, "image")

    const coverImageUrl = coverImage?.secure_url || coverImage?.url;
    if (!coverImageUrl) {
        throw new ApiError(400, "Error while uploading on avatar")
        
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                coverImage: coverImageUrl
            }
        },
        {new: true}
    ).select("-password -refreshToken")

    return res
    .status(200)
    .json(
        new ApiResponse(200, user, "Cover image updated successfully")
    )
})

const deleteUserAccount = asyncHandler(async (req , res) => {
    const user = await User.findByIdAndDelete(req.user?._id).select("-password -refreshToken")

    if(!user){
        throw new ApiError(404 , "User Not Found")
    }
    return res.status(200)
    .clearCookie("accesstoken", authCookieOptions)
    .clearCookie("refreshtoken", authCookieOptions)
    .json(new ApiResponse(200 , {}, "User Account Deleted Successfully"))
})

async function findUserByUsername(username) {
    const normalizedUsername = username?.trim().toLowerCase();
    if (!normalizedUsername) throw new ApiError(400, "Username is required");

    const user = await User.findOne({ username: normalizedUsername })
        .select("username fullName bio isDemo avatar coverImage createdAt")
        .lean();
    if (!user) throw new ApiError(404, "User not found");
    return user;
}

const getUserChannelProfile = asyncHandler(async (req, res) => {
    const channel = await findUserByUsername(req.params.username);
    const isOwnProfile = req.user?._id.toString() === channel._id.toString();
    const [postsCount, followersCount, followingCount, following] = await Promise.all([
        Post.countDocuments(isOwnProfile
            ? { owner: channel._id }
            : { owner: channel._id, status: "active" }),
        Subscription.countDocuments({ channel: channel._id }),
        Subscription.countDocuments({ subscriber: channel._id }),
        req.user && req.user._id.toString() !== channel._id.toString()
            ? Subscription.exists({ channel: channel._id, subscriber: req.user._id })
            : false,
    ]);
    const isFollowing = Boolean(following);

    return res.status(200).json(new ApiResponse(200, {
        ...channel,
        postsCount,
        followersCount,
        followingCount,
        isFollowing,
        subscribersCount: followersCount,
        ChannelsSubscribedToCount: followingCount,
        isSubscribed: isFollowing,
    }, "User profile fetched successfully"));
});

const searchUsers = asyncHandler(async (req, res) => {
    const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (query.length < 2 || query.length > 100) {
        throw new ApiError(400, "Search query must contain between 2 and 100 characters");
    }

    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchFilter = {
        $or: [
            { username: { $regex: `^${escapedQuery}`, $options: "i" } },
            { fullName: { $regex: escapedQuery, $options: "i" } },
        ],
    };
    const { page, limit, skip } = getPagination(req.query, 20);
    const [users, total] = await Promise.all([
        User.find(searchFilter)
            .select("username fullName bio isDemo avatar")
            .sort({ username: 1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        User.countDocuments(searchFilter),
    ]);

    return res.status(200).json(new ApiResponse(200, {
        items: users,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Users found successfully"));
});

const getUserProfilePosts = asyncHandler(async (req, res) => {
    const profile = await findUserByUsername(req.params.username);
    const { page, limit, skip } = getPagination(req.query);
    const filter = { owner: profile._id };
    if (req.user?._id.toString() !== profile._id.toString()) {
        filter.status = "active";
    }

    const [posts, total] = await Promise.all([
        Post.find(filter)
            .populate("owner", "username fullName avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Post.countDocuments(filter),
    ]);
    const items = await addPostEngagement(posts, req.user?._id);

    return res.status(200).json(new ApiResponse(200, {
        items,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Profile posts fetched successfully"));
});

async function getFollowList(req, res, direction) {
    const profile = await findUserByUsername(req.params.username);
    const field = direction === "followers" ? "subscriber" : "channel";
    const filter = direction === "followers"
        ? { channel: profile._id }
        : { subscriber: profile._id };
    const { page, limit, skip } = getPagination(req.query, 20);
    const [subscriptions, total] = await Promise.all([
        Subscription.find(filter)
            .populate(field, "username fullName bio isDemo avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Subscription.countDocuments(filter),
    ]);

    return res.status(200).json(new ApiResponse(200, {
        items: subscriptions.map((subscription) => subscription[field]).filter(Boolean),
        pagination: getPaginationMetadata(page, limit, total),
    }, `${direction} fetched successfully`));
}

const getUserFollowers = asyncHandler((req, res) => getFollowList(req, res, "followers"));
const getUserFollowing = asyncHandler((req, res) => getFollowList(req, res, "following"));

const followUser = asyncHandler(async (req, res) => {
    const channel = await findUserByUsername(req.params.username);
    if (channel._id.toString() === req.user._id.toString()) {
        throw new ApiError(400, "You cannot follow yourself");
    }

    try {
        await Subscription.updateOne(
            { channel: channel._id, subscriber: req.user._id },
            { $setOnInsert: { channel: channel._id, subscriber: req.user._id } },
            { upsert: true }
        );
    } catch (error) {
        if (error?.code !== 11000) throw error;
    }

    const followersCount = await Subscription.countDocuments({ channel: channel._id });
    return res.status(200).json(new ApiResponse(200, {
        isFollowing: true,
        followersCount,
    }, "User followed"));
});

const unfollowUser = asyncHandler(async (req, res) => {
    const channel = await findUserByUsername(req.params.username);
    if (channel._id.toString() === req.user._id.toString()) {
        throw new ApiError(400, "You cannot unfollow yourself");
    }

    await Subscription.deleteOne({ channel: channel._id, subscriber: req.user._id });
    const followersCount = await Subscription.countDocuments({ channel: channel._id });
    return res.status(200).json(new ApiResponse(200, {
        isFollowing: false,
        followersCount,
    }, "User unfollowed"));
});



export {resgisterUser, loginUser,
     logout, refreshAccessToken,
     changeCurrentPassword , getCurrentUser,
     UpdateAccountDetails, updateUserAvatar,
     updateUserCoverImage ,getUserChannelProfile, searchUsers,
    deleteUserAccount, getUserProfilePosts, getUserFollowers,
    getUserFollowing, followUser, unfollowUser,
     
}