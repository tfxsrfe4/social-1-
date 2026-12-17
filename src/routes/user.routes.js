const router = require("express").Router();
const { protect } = require("../middlewares/auth.middleware");
const users = require("../controllers/user.controller");

router.use(protect);
router.get("/me", users.getMe);
router.patch("/me", users.updateMe);
router.get("/search", users.searchUsers);
router.get("/suggestions", users.suggestions);
router.get("/:id", users.getProfile);
router.post("/:id/follow", users.follow);
router.delete("/:id/follow", users.unfollow);

module.exports = router;
