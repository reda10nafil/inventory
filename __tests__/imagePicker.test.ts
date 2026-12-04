// 4/12: la galleria non chiede permessi. Su Android 12 il permesso di Expo voleva anche la scrittura e rispondeva
// «negato» (Poco X3 Pro): l'avviso «Permesso negato» bloccava la galleria anche col permesso di lettura dato.
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'denied', granted: false })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ status: 'denied', granted: false })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'content://foto/1' }, { uri: 'content://foto/2' }] })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file://scatto.jpg' }] })),
}));

import * as ExpoImagePicker from 'expo-image-picker';
import { pickPhotos } from '../src/lib/imagePicker';

const mockExpo = ExpoImagePicker as unknown as Record<string, jest.Mock>;

beforeEach(() => jest.clearAllMocks());

describe('pickPhotos', () => {
  it('apre la galleria senza chiedere permessi, anche se Expo risponderebbe «negato»', async () => {
    const say = jest.fn();
    await expect(pickPhotos('gallery', 5, say)).resolves.toEqual(['content://foto/1', 'content://foto/2']);
    expect(mockExpo.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
    expect(mockExpo.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
    expect(say).not.toHaveBeenCalled();
  });

  it('non dà più foto di quante ne restano', async () => {
    await expect(pickPhotos('gallery', 1, jest.fn())).resolves.toEqual(['content://foto/1']);
  });

  it('la fotocamera chiede ancora il permesso e, negato, lo dice senza aprirsi', async () => {
    const say = jest.fn();
    await expect(pickPhotos('camera', 5, say)).resolves.toEqual([]);
    expect(mockExpo.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(mockExpo.launchCameraAsync).not.toHaveBeenCalled();
    expect(say).toHaveBeenCalledWith('Permesso negato', expect.stringContaining('fotocamera'));
  });

  it('la fotocamera con il permesso si apre', async () => {
    mockExpo.requestCameraPermissionsAsync.mockResolvedValueOnce({ status: 'granted', granted: true });
    await expect(pickPhotos('camera', 5, jest.fn())).resolves.toEqual(['file://scatto.jpg']);
  });
});
