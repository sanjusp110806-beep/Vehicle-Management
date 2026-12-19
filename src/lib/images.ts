import type { ImageKey } from '../shared/types.ts';

export const HERO_DEPOT_IMAGE = '/src/assets/images/hero_fleet_depot_1797679760663.jpg';

export const VEHICLE_IMAGES: Record<ImageKey, string> = {
  suv: '/src/assets/images/vehicle_suv_1797679761918.jpg',
  sedan: '/src/assets/images/vehicle_sedan_1797679760720.jpg',
  van: '/src/assets/images/vehicle_van_1797679762841.jpg',
  truck: '/src/assets/images/vehicle_truck_1797679762658.jpg',
  shuttle: '/src/assets/images/vehicle_shuttle_1797679762106.jpg',
};

export function getVehicleImage(key?: string | null): string {
  if (key && key in VEHICLE_IMAGES) {
    return VEHICLE_IMAGES[key as ImageKey];
  }
  return VEHICLE_IMAGES.suv;
}
