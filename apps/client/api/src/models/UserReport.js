const mongoose=require('mongoose');
const {categories,transitions}=require('../utils/feedbackPolicy');
const O=mongoose.Schema.Types.ObjectId;
const attachment=new mongoose.Schema({key:{type:String,required:true},name:String,mime:String,size:Number});
const event=new mongoose.Schema({type:{type:String,required:true},actorId:{type:O,required:true},actorRole:{type:String,enum:['patient','provider','admin'],required:true},audience:{type:String,enum:['reporter','reported','internal'],required:true},text:String,previous:String,next:String,outcome:String,attachments:[attachment],createdAt:{type:Date,default:Date.now}});
const schema=new mongoose.Schema({bookingId:{type:O,ref:'Booking',required:true},reporterUserId:{type:O,ref:'User',required:true},reporterRole:{type:String,enum:['patient','provider'],required:true},reportedUserId:{type:O,ref:'User',required:true},reportedRole:{type:String,enum:['patient','provider'],required:true},reporterName:String,reportedName:String,category:{type:String,enum:categories,required:true},description:{type:String,required:true,maxlength:4000},status:{type:String,enum:Object.keys(transitions),default:'submitted'},awaitingUserId:O,reportedInvited:{type:Boolean,default:false},resolution:{outcome:String,summary:String,at:Date,byStaffId:O},events:[event]}, {timestamps:true,optimisticConcurrency:true});
schema.index({reporterUserId:1,createdAt:-1});schema.index({reportedUserId:1,reportedInvited:1,createdAt:-1});schema.index({status:1,createdAt:-1});schema.index({bookingId:1});
module.exports=mongoose.model('UserReport',schema,'userreports');
