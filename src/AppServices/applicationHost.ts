import type { CommunityCommand } from "@/Commands/commands.types";
export type { CommunityCommand } from "@/Commands/commands.types";

import type { MediaUploadFactory } from "./mediaUpload";
/** Optional host session controls used by shared application chrome. */
export interface ApplicationSessionApi {
  isSignedIn(): boolean;
  initialize(): Promise<void>;
  requestSignIn(): void;
  signOut(): Promise<void>;
}

export interface HostConfigurationApi {
  readFeatureFlags(): Promise<Record<string, { enabled?: boolean }>>;
  readWelcomeExample(): Promise<string | undefined>;
}

export interface HostCatalogApi {
  readViewUrls(): Promise<string[]>;
  readCommunityCommands(): Promise<CommunityCommand[]>;
}

export interface LocationLookupApi {
  readLocationName(): Promise<string | undefined>;
}

export type ApplicationHostServices = {
  session?: ApplicationSessionApi;
  configuration?: HostConfigurationApi;
  mediaUpload?: MediaUploadFactory;
  catalogs?: HostCatalogApi;
  location?: LocationLookupApi;
};

const registrations = new Map<string, ApplicationHostServices>();

export const registerApplicationHostServices = (
  packageId: string,
  services: ApplicationHostServices,
) => {
  for (const key of [
    "session",
    "configuration",
    "mediaUpload",
    "catalogs",
    "location",
  ] as const) {
    if (!services[key]) continue;
    for (const [owner, existing] of registrations) {
      if (owner !== packageId && existing[key]) {
        throw new Error(
          `Application service "${key}" is already owned by "${owner}"`,
        );
      }
    }
  }
  const registration = { ...services };
  registrations.set(packageId, registration);
  return () => {
    if (registrations.get(packageId) === registration) {
      registrations.delete(packageId);
    }
  };
};

const getService = <Key extends keyof ApplicationHostServices>(key: Key) => {
  for (const services of registrations.values()) {
    if (services[key]) return services[key];
  }
};

export const getOptionalApplicationSessionApi = () => getService("session");
export const getOptionalHostConfigurationApi = () =>
  getService("configuration");

export const getOptionalMediaUploadFactory = () => getService("mediaUpload");

export const getOptionalHostCatalogApi = () => getService("catalogs");

export const getOptionalLocationLookupApi = () => getService("location");
