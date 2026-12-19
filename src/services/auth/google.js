const crypto=require('node:crypto');
const {OAuth2Client}=require('google-auth-library');
const env=require('../../config/env');
const User=require('../../models/User');
const {PlatformSetting}=require('../../models');

const scopes=['openid','email','profile'];
function fail(status,message){const e=new Error(message);e.status=status;return e;}
function config(){const clientId=env.GOOGLE_AUTH_CLIENT_ID||env.GMAIL_CLIENT_ID,clientSecret=env.GOOGLE_AUTH_CLIENT_SECRET||env.GMAIL_CLIENT_SECRET,redirectUri=env.GOOGLE_AUTH_REDIRECT_URI||`${env.APP_URL.replace(/\/$/,'')}/api/auth/google/callback`;if(!clientId||!clientSecret)throw fail(503,'Google sign-in is not configured. Add Google OAuth client credentials in Render.');return {clientId,clientSecret,redirectUri};}
function client(){const c=config();return new OAuth2Client(c.clientId,c.clientSecret,c.redirectUri);}
function makeAuthorizationUrl(state,nonce){const c=client();return c.generateAuthUrl({access_type:'online',include_granted_scopes:true,scope:scopes,state,nonce,prompt:'select_account'});}
async function verifyCallback(code,nonce){const c=client();let tokens;try{({tokens}=await c.getToken(code));}catch{throw fail(401,'Google sign-in authorization failed. Please try again.');}if(!tokens.id_token)throw fail(401,'Google did not return an identity token.');let payload;try{const ticket=await c.verifyIdToken({idToken:tokens.id_token,audience:config().clientId});payload=ticket.getPayload();}catch{throw fail(401,'Google identity token could not be verified.');}if(!payload?.sub||!payload.email||payload.email_verified!==true||payload.nonce!==nonce)throw fail(401,'Google account identity could not be verified.');let user=await User.findOne({googleId:payload.sub});if(!user){user=await User.findOne({email:payload.email.toLowerCase()});if(user){user.googleId=payload.sub;}else{const setting=await PlatformSetting.findOne({key:'publicRegistrationEnabled'}).lean();if(!(setting?setting.value===true:env.PUBLIC_REGISTRATION_ENABLED))throw fail(403,'Public registration is disabled. Ask the administrator to enable registration first.');user=new User({googleId:payload.sub,email:payload.email.toLowerCase(),fullName:payload.name||'',pictureUrl:payload.picture||undefined});}}else if(payload.picture)user.pictureUrl=payload.picture;await user.save();return {id:user.id,email:user.email,fullName:user.fullName||'',pictureUrl:user.pictureUrl||''};}
function createState(){return {state:crypto.randomBytes(32).toString('base64url'),nonce:crypto.randomBytes(32).toString('base64url')};}
module.exports={scopes,config,makeAuthorizationUrl,verifyCallback,createState};
