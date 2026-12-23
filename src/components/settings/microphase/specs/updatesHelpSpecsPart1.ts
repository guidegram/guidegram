import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const UPDATES_HELP_SPECS_PART_1: MicrophaseSuiteSpec[] = [
  {
    id: "m071",
    phase: "Phase 071 • Layer 232",
    title: "میکروفاز ۰۷۱: همگام‌سازی وضعیت و آپدیت‌های زنده تلگرام (Updates Domain Part 1)",
    subtitle: "مدیریت دنباله رویدادهای زنده، دریافت آخرین وضعیت سیستم PTS/QTS کلاینت و همگام‌سازی اختلاف پیام‌های کاربر و کانال‌ها:",
    accent: "emerald",
    sharedFields: [
      { key: "m071DiffPts", type: "number", placeholder: "PTS مبدا..." },
      { key: "m071DiffQts", type: "number", placeholder: "QTS مبدا..." },
      { key: "m071ChanDiffPeer", placeholder: "شناسه کانال..." },
      { key: "m071ChanDiffPts", type: "number", placeholder: "PTS..." },
    ],
    operations: [
      {
        id: "updatesGetStateRaw_0",
        title: "۱. وضعیت جاری (getState)",
        rpcName: "updates.getState",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updatesGetStateRaw",
        buildArgs: (v, s) => [],
      },
      {
        id: "updatesGetDifferenceRaw_1",
        title: "۲. تفاوت پیام‌ها (getDifference)",
        rpcName: "updates.getDifference",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updatesGetDifferenceRaw",
        buildArgs: (v, s) => [{
        pts: String(s['m071DiffPts'] ?? '') ? Number(String(s['m071DiffPts'] ?? '')) : 1,
        qts: String(s['m071DiffQts'] ?? '') ? Number(String(s['m071DiffQts'] ?? '')) : 1,
      }],
      },
      {
        id: "updatesGetChannelDifferenceRaw_2",
        title: "۳. تفاوت کانال (getChannelDiff)",
        rpcName: "updates.getChannelDifference",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updatesGetChannelDifferenceRaw",
        buildArgs: (v, s) => [{
        channel: String(s['m071ChanDiffPeer'] ?? '').trim(),
        pts: String(s['m071ChanDiffPts'] ?? '') ? Number(String(s['m071ChanDiffPts'] ?? '')) : 1,
      }],
      },
    ],
  },
  {
    id: "m072",
    phase: "Phase 072 • Layer 232",
    title: "میکروفاز ۰۷۲: مدیریت و گالری تصاویر پروفایل (Photos Domain Part 1)",
    subtitle: "مدیریت عکس‌های پروفایل کاربر و مخاطبان، استعلام تاریخچه تصاویر، فعال‌سازی عکس پیشین و حذف عکس‌ها:",
    accent: "emerald",
    sharedFields: [
      { key: "m072UpdateFallback", type: "checkbox", defaultValue: false },
      { key: "m072UpdatePhotoId", placeholder: "شناسه Photo ID..." },
      { key: "m072DeletePhotoId", placeholder: "شناسه Photo ID جهت حذف..." },
      { key: "m072ContactSuggest", type: "checkbox", defaultValue: false },
      { key: "m072ContactUserId", placeholder: "شناسه کاربری مخاطب..." },
    ],
    operations: [
      {
        id: "photosGetUserPhotosRaw_0",
        title: "۱. استعلام تصاویر (getUserPhotos)",
        rpcName: "photos.getUserPhotos",
        fields: [
          { key: "m072UserPhotosUserId", placeholder: "شناسه کاربر (خالی = خود اکانت)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "photosGetUserPhotosRaw",
        buildArgs: (v, s) => [{
        userId: String(v['m072UserPhotosUserId'] ?? '').trim() || undefined,
        limit: 10,
      }],
      },
      {
        id: "photosUpdateProfilePhotoRaw_1",
        title: "۲. فعال‌سازی عکس پروفایل (updateProfilePhoto)",
        rpcName: "photos.updateProfilePhoto",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "photosUpdateProfilePhotoRaw",
        buildArgs: (v, s) => [{
        id: String(s['m072UpdatePhotoId'] ?? '').trim(),
        fallback: bool(s, 'm072UpdateFallback'),
      }],
      },
      {
        id: "photosDeletePhotosRaw_2",
        title: "۳. حذف تصویر (deletePhotos)",
        rpcName: "photos.deletePhotos",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "photosDeletePhotosRaw",
        buildArgs: (v, s) => [{
        id: [String(s['m072DeletePhotoId'] ?? '').trim()],
      }],
      },
      {
        id: "photosUploadContactProfilePhotoRaw_3",
        title: "۴. عکس اختصاصی مخاطب (uploadContactPhoto)",
        rpcName: "photos.uploadContactProfilePhoto",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "photosUploadContactProfilePhotoRaw",
        buildArgs: (v, s) => [{
        userId: String(s['m072ContactUserId'] ?? '').trim(),
        suggest: bool(s, 'm072ContactSuggest'),
        save: true,
      }],
      },
    ],
  },
  {
    id: "m073",
    phase: "Phase 073 • Layer 232",
    title: "میکروفاز ۰۷۳: مدیریت آپلود و دریافت فایل‌های وب و CDN (Upload Domain Part 1)",
    subtitle: "دریافت فایل از وب، ارسال تکه‌ای فایل‌های بزرگ، استعلام هش‌های CDN و پردازش لایه‌ای داده‌ها:",
    accent: "cyan",
    sharedFields: [
      { key: "m073BigFileId", placeholder: "شناسه فایل..." },
      { key: "m073BigFilePart", type: "number", placeholder: "پارت...", defaultValue: "0" },
      { key: "m073CdnToken", placeholder: "توکن هگزادسیمال CDN..." },
    ],
    operations: [
      {
        id: "uploadGetWebFileRaw_0",
        title: "۱. دریافت وب‌فایل (getWebFile)",
        rpcName: "upload.getWebFile",
        fields: [
          { key: "m073WebFileUrl", placeholder: "آدرس اینترنتی فایل..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "uploadGetWebFileRaw",
        buildArgs: (v, s) => [{
        location: {
          _: 'inputWebFileLocation',
          url: String(v['m073WebFileUrl'] ?? '').trim(),
          accessHash: 0n,
        },
        offset: 0,
        limit: 131072,
      }],
      },
      {
        id: "uploadSaveBigFilePartRaw_1",
        title: "۲. آپلود فایل بزرگ (saveBigFilePart)",
        rpcName: "upload.saveBigFilePart",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "uploadSaveBigFilePartRaw",
        buildArgs: (v, s) => {
      const dummyId = String(s['m073BigFileId'] ?? '').trim() || String(Date.now())
const partIdx = parseInt(String(s['m073BigFilePart'] ?? '')) || 0
const dummyBytes = new Uint8Array([1, 2, 3, 4, 5])
      return [{
        fileId: dummyId,
        filePart: partIdx,
        fileTotalParts: partIdx + 1,
        bytes: dummyBytes,
      }]
    },
      },
      {
        id: "uploadGetCdnFileHashesRaw_2",
        title: "۳. هش‌های CDN (getCdnHashes)",
        rpcName: "upload.getCdnFileHashes",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "uploadGetCdnFileHashesRaw",
        buildArgs: (v, s) => {
      const token = String(s['m073CdnToken'] ?? '').trim() || '0102030405'
      return [{
        fileToken: token,
        offset: 0,
      }]
    },
      },
    ],
  },
  {
    id: "m074",
    phase: "Phase 074 • Layer 232",
    title: "میکروفاز ۰۷۴: آپلود قطعات فایل استاندارد (Upload Domain Part 2)",
    subtitle: "ارسال قطعات فایل‌های استاندارد (زیر ۱۰ مگابایت) با ساختار دودویی لایه ۲۳۲ تلگرام:",
    accent: "cyan",
    operations: [
      {
        id: "uploadSaveFilePartRaw_0",
        title: "uploadSaveFilePartRaw",
        rpcName: "upload.saveFilePart",
        fields: [
          { key: "m074FileId", placeholder: "شناسه فایل (File ID)..." },
          { key: "m074FilePart", type: "number", placeholder: "شماره پارت...", defaultValue: "0" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "uploadSaveFilePartRaw",
        buildArgs: (v, s) => {
      const dummyId = String(v['m074FileId'] ?? '').trim() || String(Date.now())
const partIdx = parseInt(String(v['m074FilePart'] ?? '')) || 0
const dummyBytes = new Uint8Array([10, 20, 30, 40])
      return [{
        fileId: dummyId,
        filePart: partIdx,
        bytes: dummyBytes,
      }]
    },
      },
    ],
  },
]
