import { InvalidArgumentError } from '../domain-error';

/** Value Object: coordenada geográfica (WGS84). Usado em check-in/out e localização do colaborador. */
export class GeoPoint {
  private constructor(
    readonly latitude: number,
    readonly longitude: number,
  ) {}

  static create(latitude: number, longitude: number): GeoPoint {
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new InvalidArgumentError('Latitude deve estar entre -90 e 90');
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new InvalidArgumentError('Longitude deve estar entre -180 e 180');
    }
    return new GeoPoint(latitude, longitude);
  }

  static createOptional(
    latitude?: number | null,
    longitude?: number | null,
  ): GeoPoint | null {
    if (latitude == null || longitude == null) return null;
    return GeoPoint.create(latitude, longitude);
  }

  /** Distância em metros (fórmula de Haversine) — útil para validar check-in perto do cliente. */
  distanceTo(other: GeoPoint): number {
    const R = 6_371_000;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(other.latitude - this.latitude);
    const dLng = toRad(other.longitude - this.longitude);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(this.latitude)) *
        Math.cos(toRad(other.latitude)) *
        Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  toJSON() {
    return { latitude: this.latitude, longitude: this.longitude };
  }
}
