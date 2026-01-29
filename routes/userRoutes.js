// routes/userRoutes.js
const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const verifyJWT = require('../middleware/routeMiddleware');
// Public routes
router.post('/login', userController.loginUser);
router.get('/getuser/bytoken',verifyJWT,userController.getUserbyToken)
// Protected routes
// router.post('/upgrade', userController.upgradeUser);
router.post('/deactivate', userController.deactivateUser);
router.get('/binarystructure/:id',verifyJWT,userController.getBinaryTree)
router.post('/user/createAdmin', userController.createAdmin);



router.post('/register', userController.registerUser);
router.put('/upgrade',userController.upgradeUser)
router.put('/previewUpgrade',userController.previewUpgrade)
router.get('/getLevelPriceInSun', userController.getLevelPriceInSun)
router.get('/getPackagePriceInSun', userController.getPackagePriceInSun)
router.get('/getPlacementUpline', userController.getPlacementUpline)
router.get('/getChildren', userController.getChildren)
router.get('/getReferrals', userController.getReferrals)
router.get('/getBronzeReferrals', userController.getBronzeReferrals)
router.get('/getDownlinesByPackage', userController.getDownlinesByPackage)
router.get('/getUser', userController.getUser)
router.get('/getPriceFromOracle', userController.getPriceFromOracle)
router.get('/gettotalUserCount', userController.gettotalUserCount)
router.get('/getUserByWallet', userController.getUserByWallet)
router.get('/levelPrice', userController.levelPrice)
router.get('/packagePrice', userController.packagePrice)

router.get('/getUserStats', userController.getUserStats);

router.get('/getAdminTransaction', userController.getAdminTransaction)
router.get('/getReferralTransaction', userController.getReferralTransaction)
router.get('/getSponsorTransaction', userController.getSponsorTransaction)
router.get('/getPlacementTransaction', userController.getPlacementTransaction)
router.get('/getCommunityTransaction', userController.getCommunityTransaction)
router.get('/getGlobalReferralTransaction', userController.getGlobalReferralTransaction)
router.get('/getGlobalIncomeTransaction', userController.getGlobalIncomeTransaction)




module.exports = router;
