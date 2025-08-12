
import walletSlice from '../wallet/walletSlice';
import handleCart from './handleCart'
import { combineReducers } from "redux";
const rootReducers = combineReducers({
    handleCart,
    wallet: walletSlice.reducer,
})
export default rootReducers