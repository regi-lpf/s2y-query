const { findVideos, findVideosDetailed } = require('./parser');

module.exports = {
  search: findVideos,
  searchDetailed: findVideosDetailed
};
