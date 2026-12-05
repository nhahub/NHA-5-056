const AdminNotification=require('../models/AdminNotification');
async function notifyStaff(data){try{return await AdminNotification.findOneAndUpdate({eventKey:data.eventKey},{$setOnInsert:data},{upsert:true,runValidators:true,returnDocument:'after'});}catch(error){if(error.code!==11000)console.error('Staff notification failed:',error.code||error.name);return null;}}
module.exports={notifyStaff};
