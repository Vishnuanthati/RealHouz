export const onlineEnabled=()=>Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const isOnline=(method:string)=>['Online payment','UPI','Advance payment'].includes(method);
