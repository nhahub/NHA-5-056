/**
 * People in the auth mosaic.
 * Free photos by Vitaly Gariev on Unsplash (Unsplash License: https://unsplash.com/license).
 *
 * To change a photo: open it on unsplash.com, copy the "photo-…" id from the image address and paste it here.
 * To use your own photos: put them in /public/images/auth and set src to '/images/auth/<name>.jpg'.
 * `ratio` is the tile shape: '1:1' for a square tile, '2:1' for the wide tile.
 */
function unsplash(id, ratio = '1:1') {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&crop=faces&ar=${ratio}`;
}

export const MOSAIC_PHOTOS = {
  man: {
    src: unsplash('photo-1758691030490-fe1cb6c972ce'),
    page: 'https://unsplash.com/photos/okF-Uz_U0Yg', // elderly man smiling at home
  },
  woman: {
    src: unsplash('photo-1758686254563-5c5ab338c8b9'),
    page: 'https://unsplash.com/photos/IihDS3WZGlY', // elderly woman smiling at home
  },
  visit: {
    src: unsplash('photo-1758691462321-9b6c98c40f7e', '2:1'),
    page: 'https://unsplash.com/photos/BUNNEclz-yQ', // doctor visiting an elderly man at home
  },
  couple: {
    src: unsplash('photo-1758691031787-90867cb6fb2c'),
    page: 'https://unsplash.com/photos/-FYWsRxATAE', // elderly couple smiling on a couch
  },
};
