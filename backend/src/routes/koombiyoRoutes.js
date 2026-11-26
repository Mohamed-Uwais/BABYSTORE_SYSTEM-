const express = require('express');
const router = express.Router();
const koombiyoController = require('../controllers/koombiyoController');
// Legacy external calls remain unavailable until provider documentation/access is verified.
router.use((req,res)=>res.status(503).json({success:false,message:'Live courier adapter is not verified. Prepare a parcel snapshot in Delivery operations; mock mode never creates a real shipment.'}));

router.post('/create-waybill', koombiyoController.createWaybill);
router.get('/track/:waybill_no', koombiyoController.trackOrder);
router.post('/cancel/:waybill_no', koombiyoController.cancelShipment);
router.get('/label/:waybill_no', koombiyoController.getLabel);
router.get('/track-order/:order_id', koombiyoController.trackOnDemand);

module.exports = router;
