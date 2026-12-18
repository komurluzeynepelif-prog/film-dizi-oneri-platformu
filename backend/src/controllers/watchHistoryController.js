const createUserListController = require('./userListController');

const watchHistoryController = createUserListController('watched');

module.exports = {
  getWatchHistory: watchHistoryController.getItems,
  markWatched: watchHistoryController.addItem,
  removeWatched: watchHistoryController.removeItem,
};
