'use strict';
// Known cross-API reference graph. No mutations and no signed URLs. A missing match is
// NOT authorization to delete bytes: legacy external/encoded URLs or unknown fields may exist.
function queries({id,key}, {includeCurrentDocuments=false}={}) {
  const refs=[];
  const add=(collection,fields,values)=>{
    const clauses=fields.flatMap(field=>values.filter(v=>v!=null&&v!=='').map(value=>({[field]:value})));
    if(clauses.length){const existing=refs.find(r=>r.collection===collection);if(existing)existing.filter.$or.push(...clauses);else refs.push({collection,filter:{$or:clauses}});}
  };
  if(id) {
    add('User_Documents',['previousDocumentId'],[id]);
    add('patientverifications',['idDocumentId','selfieDocumentId','idBackDocumentId'],[id]);
    add('providerdocuments',['_id','userDocumentId','previousDocumentId'],[id]);
    add('provideridentitychecks',['idDocumentId','idBackDocumentId','documentId'],[id]);
    add('patientcapturesessions',['documentId'],[id]);
    add('Provider_Verifications',['identityVerification.supportingDocumentIds','licenseVerification.supportingDocumentIds','experienceVerification.supportingDocumentIds','skillsAssessment.supportingDocumentIds'],[id]);
  }
  if(key) {
    if(includeCurrentDocuments)add('User_Documents',['storageKey','fileUrl'],[key]);
    add('patientverifications',['idDocumentKey','idBackDocumentKey','selfieKey','idDocumentUrl','selfieUrl'],[key]);
    add('providerdocuments',['fileUrl'],[key]);
    add('provideridentitychecks',['idDocumentKey','idBackDocumentKey','selfieKey','supersededSelfies.key'],[key]);
    add('userreports',['events.attachments.key'],[key]);
  }
  return refs;
}
async function isReferenced(db, evidence, {session,includeCurrentDocuments=false}={}) {
  for(const {collection,filter} of queries(evidence,{includeCurrentDocuments})) {
    const row=await db.collection(collection).findOne(filter,{projection:{_id:1},maxTimeMS:5000,...(session?{session}:{})});
    if(row)return true;
  }
  return false;
}
module.exports={queries,isReferenced};
