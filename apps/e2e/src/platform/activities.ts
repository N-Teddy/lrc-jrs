import type { APIRequestContext, APIResponse } from '@playwright/test';
import { apiPath } from './api-client';
import type { MultipartFile } from './multipart';

type MultipartValue =
  | string
  | number
  | boolean
  | { name: string; mimeType: string; buffer: Buffer };

export interface ActivityListParams {
  townId?: string;
  hostTownId?: string;
  year?: number;
  month?: number;
  activityType?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

/**
 * Thin black-box client for /api/activities/* endpoints (activity CRUD,
 * attendance, reports, and drive administration). Returns raw
 * APIResponses — callers assert status/envelope.
 */
export class ActivitiesClient {
  constructor(private readonly api: APIRequestContext) {}

  private auth(token?: string): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }

  private qs(params: object): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        search.set(key, String(value));
      }
    }
    return search.size ? `?${search.toString()}` : '';
  }

  list(
    token: string | undefined,
    params: ActivityListParams = {},
    headers: Record<string, string> = {},
  ): Promise<APIResponse> {
    return this.api.get(apiPath(`/activities${this.qs(params)}`), {
      headers: { ...this.auth(token), ...headers },
    });
  }

  stats(
    token: string | undefined,
    params: Record<string, unknown> = {},
    headers: Record<string, string> = {},
  ): Promise<APIResponse> {
    return this.api.get(apiPath(`/activities/stats${this.qs(params)}`), {
      headers: { ...this.auth(token), ...headers },
    });
  }

  get(
    token: string | undefined,
    id: string,
    headers: Record<string, string> = {},
  ): Promise<APIResponse> {
    return this.api.get(apiPath(`/activities/${id}`), {
      headers: { ...this.auth(token), ...headers },
    });
  }

  memberHistory(
    token: string | undefined,
    memberId: string,
  ): Promise<APIResponse> {
    return this.api.get(apiPath(`/activities/member/${memberId}/history`), {
      headers: this.auth(token),
    });
  }

  create(
    token: string | undefined,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/activities'), {
      headers: this.auth(token),
      data: payload,
    });
  }

  update(
    token: string | undefined,
    id: string,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.patch(apiPath(`/activities/${id}`), {
      headers: this.auth(token),
      data: payload,
    });
  }

  remove(token: string | undefined, id: string): Promise<APIResponse> {
    return this.api.delete(apiPath(`/activities/${id}`), {
      headers: this.auth(token),
    });
  }

  // ---- Attendance ----

  getAttendance(token: string | undefined, id: string): Promise<APIResponse> {
    return this.api.get(apiPath(`/activities/${id}/attendance`), {
      headers: this.auth(token),
    });
  }

  recordAttendance(
    token: string | undefined,
    id: string,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.getAttendance(token, id).then(async (response) => {
      let attendance: { data?: { version?: number } } = {};
      try {
        attendance = await response.json();
      } catch {}
      return this.api.post(apiPath(`/activities/${id}/attendance`), {
        headers: this.auth(token),
        data: {
          ...payload,
          expectedVersion:
            payload.expectedVersion ?? attendance.data?.version ?? 0,
        },
      });
    });
  }

  lockAttendance(
    token: string | undefined,
    id: string,
    reason?: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath(`/activities/${id}/attendance/lock`), {
      headers: this.auth(token),
      data: reason ? { reason } : {},
    });
  }

  unlockAttendance(
    token: string | undefined,
    id: string,
    reason?: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath(`/activities/${id}/attendance/unlock`), {
      headers: this.auth(token),
      data: reason ? { reason } : {},
    });
  }

  // ---- Activity reports ----

  uploadReport(
    token: string | undefined,
    id: string,
    options: {
      files: MultipartFile[];
      summary?: string;
      folderId?: string;
    },
  ): Promise<APIResponse> {
    const form: Record<string, MultipartValue> = {};
    if (options.summary) form.summary = options.summary;
    if (options.folderId) form.folderId = options.folderId;
    // AnyFilesInterceptor collects every file part regardless of field name.
    options.files.forEach((file, index) => {
      form[`file_${index}`] = {
        name: file.name,
        mimeType: file.mimeType,
        buffer: file.buffer,
      };
    });
    return this.api.post(apiPath(`/activities/${id}/report`), {
      headers: this.auth(token),
      multipart: form,
    });
  }

  deleteReportFile(
    token: string | undefined,
    id: string,
    fileId: string,
  ): Promise<APIResponse> {
    return this.api.delete(apiPath(`/activities/${id}/report/${fileId}`), {
      headers: this.auth(token),
    });
  }

  // ---- Drive administration (/activities/report/*) ----

  driveFolders(token?: string): Promise<APIResponse> {
    return this.api.get(apiPath('/activities/report/folders'), {
      headers: this.auth(token),
    });
  }

  driveFiles(
    token: string | undefined,
    folderId?: string,
  ): Promise<APIResponse> {
    return this.api.get(
      apiPath(`/activities/report/drive-files${this.qs({ folderId })}`),
      { headers: this.auth(token) },
    );
  }

  driveUpload(
    token: string | undefined,
    options: {
      files: MultipartFile[];
      summary?: string;
      folderId?: string;
    },
  ): Promise<APIResponse> {
    const form: Record<string, MultipartValue> = {};
    if (options.summary) form.summary = options.summary;
    if (options.folderId) form.folderId = options.folderId;
    options.files.forEach((file, index) => {
      form[`file_${index}`] = {
        name: file.name,
        mimeType: file.mimeType,
        buffer: file.buffer,
      };
    });
    return this.api.post(apiPath('/activities/report/drive-upload'), {
      headers: this.auth(token),
      multipart: form,
    });
  }

  driveDeleteFile(
    token: string | undefined,
    fileId: string,
  ): Promise<APIResponse> {
    return this.api.delete(apiPath(`/activities/report/drive-file/${fileId}`), {
      headers: this.auth(token),
    });
  }

  driveCreateFolder(
    token: string | undefined,
    name: string,
    parentId?: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/activities/report/drive-folders'), {
      headers: this.auth(token),
      data: { name, ...(parentId ? { parentId } : {}) },
    });
  }

  driveRenameFolder(
    token: string | undefined,
    id: string,
    name: string,
  ): Promise<APIResponse> {
    return this.api.patch(apiPath(`/activities/report/drive-folders/${id}`), {
      headers: this.auth(token),
      data: { name },
    });
  }

  driveDeleteFolder(
    token: string | undefined,
    id: string,
  ): Promise<APIResponse> {
    return this.api.delete(apiPath(`/activities/report/drive-folders/${id}`), {
      headers: this.auth(token),
    });
  }

  driveStream(token: string | undefined, fileId: string): Promise<APIResponse> {
    return this.api.get(
      apiPath(`/activities/report/drive-file/${fileId}/stream`),
      { headers: this.auth(token) },
    );
  }

  driveDownload(
    token: string | undefined,
    fileId: string,
  ): Promise<APIResponse> {
    return this.api.get(
      apiPath(`/activities/report/drive-file/${fileId}/download`),
      { headers: this.auth(token) },
    );
  }

  // ---- Reservations ----

  updateReservationSettings(
    token: string | undefined,
    activityTypes: string[],
  ): Promise<APIResponse> {
    return this.api.patch(apiPath('/reservation-settings'), {
      headers: this.auth(token),
      data: { activityTypes },
    });
  }

  createReservationLink(
    token: string | undefined,
    activityId: string,
    townId: string,
  ): Promise<APIResponse> {
    return this.api.post(apiPath('/reservation-links'), {
      headers: this.auth(token),
      data: { activityId, townId },
    });
  }

  reservationLinks(
    token: string | undefined,
    activityId: string,
  ): Promise<APIResponse> {
    return this.api.get(
      apiPath(`/activities/${activityId}/reservation-links`),
      {
        headers: this.auth(token),
      },
    );
  }

  publicReservationInfo(token: string): Promise<APIResponse> {
    return this.api.get(apiPath(`/public/reservations/${token}`));
  }

  publicReserve(
    token: string,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.post(apiPath(`/public/reservations/${token}`), {
      data: payload,
    });
  }

  reserveFromApp(
    token: string | undefined,
    activityId: string,
    payload: Record<string, unknown>,
  ): Promise<APIResponse> {
    return this.api.post(apiPath(`/activities/${activityId}/reservations`), {
      headers: this.auth(token),
      data: payload,
    });
  }

  reservations(
    token: string | undefined,
    activityId: string,
  ): Promise<APIResponse> {
    return this.api.get(apiPath(`/activities/${activityId}/reservations`), {
      headers: this.auth(token),
    });
  }

  removeReservation(
    token: string | undefined,
    activityId: string,
    reservationId: string,
  ): Promise<APIResponse> {
    return this.api.delete(
      apiPath(`/activities/${activityId}/reservations/${reservationId}`),
      { headers: this.auth(token) },
    );
  }
}
