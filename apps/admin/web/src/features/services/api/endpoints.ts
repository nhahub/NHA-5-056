/**
 * src/features/services/api/endpoints.ts
 * ------------------------------------------------------------------
 * RTK Query endpoints for services (catalog v3, categories, cards, accesses)
 * and the online exams reference list used by the assessment section.
 */

import { baseApi } from '@/store/baseApi';
import { unwrapList, unwrapSingle, type ListEnvelope, type SingleEnvelope } from '@/lib/response';
import type {
  ServiceCatalogListParams,
  ServiceCatalogListResponse,
  ServiceCatalogItem,
  ServiceCatalogCreateRequest,
  ServiceCatalogUpdateRequest,
  ServiceCategory,
  ServiceCategoryListParams,
  ServiceCategoryCreateRequest,
  ServiceCategoryUpdateRequest,
  OnlineExamListParams,
  OnlineExamListResponse,
  OnlineExamListItem,
  ServiceCardListParams,
  ServiceCardListResponse,
  ServiceCard,
  ServiceApplicationListParams,
  ServiceApplicationListResponse,
  ServiceApplicationDetail,
  ServiceDocumentDownloadUrl,
  ApproveRequirementsRequest,
  RequestInfoRequest,
  SetAssessmentRequest,
  AssignOnlineExamRequest,
  AllowRetakeRequest,
  RejectApplicationRequest,
  RejectServiceDocumentRequest,
  AddInternalNoteRequest,
  RevokeApplicationRequest,
  SchedulePracticalRequest,
  RecordPracticalResultRequest,
  ReviewRescheduleRequest,
  OnlineExamDetail,
  OnlineExamWriteRequest,
  OnlineExamUpdateRequest,
  OnlineExamStatsSummary,
  ExamAttemptListParams,
  ExamAttemptListResponse,
  ExamAttemptStatsSummary,
  ExamAttemptDetail,
  GradeAttemptRequest,
  QuestionBankEntry,
  QuestionBankListParams,
  QuestionBankListResponse,
  QuestionBankWriteRequest,
} from '../types';

type CategoryRecord = Omit<ServiceCategory, 'id'> & { _id: string };
type RawOnlineExamRecord = Omit<OnlineExamListItem, 'id'> & { id?: string; _id?: string };

const unwrapApplicationDetail = (response: unknown) =>
  unwrapSingle(response as SingleEnvelope<ServiceApplicationDetail>);

const applicationMutationTags = (id: string) => [
  { type: 'ServiceApplication' as const, id },
  { type: 'ServiceApplications' as const, id: 'LIST' },
  { type: 'Dashboard' as const },
];

export const servicesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    uploadCatalogMedia: builder.mutation<{status:string;data:{imageUrl:string}}, File>({
      query: (file) => ({url:'/catalog-media',method:'POST',body:file,headers:{'Content-Type':file.type}}),
    }),
    // ============= Service Catalog =============
    getCatalogItems: builder.query<ServiceCatalogListResponse, ServiceCatalogListParams>({
      query: (params) => ({
        url: '/service-catalog',
        params: {
          page: params.page || 1,
          limit: params.limit || 20,
          status: params.status,
          isActive: params.isActive,
          categoryId: params.categoryId,
          professionId: params.professionId,
          assessmentType: params.assessmentType,
          featured: params.featured,
          q: params.q,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ catalogItems: ServiceCatalogItem[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.catalogItems.map(({ id }) => ({ type: 'ServiceCatalog' as const, id })),
              { type: 'ServiceCatalog', id: 'LIST' },
            ]
          : [{ type: 'ServiceCatalog', id: 'LIST' }],
    }),

    getCatalogItem: builder.query<{ catalogItem: ServiceCatalogItem }, string>({
      query: (id) => `/service-catalog/${id}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ catalogItem: ServiceCatalogItem }>),
      providesTags: (_result, _error, id) => [{ type: 'ServiceCatalog', id }],
    }),

    createCatalogItem: builder.mutation<{ catalogItem: ServiceCatalogItem }, ServiceCatalogCreateRequest>({
      query: (data) => ({
        url: '/service-catalog',
        method: 'POST',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ catalogItem: ServiceCatalogItem }>),
      invalidatesTags: [{ type: 'ServiceCatalog', id: 'LIST' }, { type: 'ServiceCategories', id: 'LIST' }],
    }),

    updateCatalogItem: builder.mutation<{ catalogItem: ServiceCatalogItem }, { id: string; data: ServiceCatalogUpdateRequest }>({
      query: ({ id, data }) => ({
        url: `/service-catalog/${id}`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ catalogItem: ServiceCatalogItem }>),
      invalidatesTags: (__result, __error, { id }) => [
        { type: 'ServiceCatalog', id },
        { type: 'ServiceCatalog', id: 'LIST' },
        { type: 'ServiceCategories', id: 'LIST' },
      ],
    }),

    publishCatalogItem: builder.mutation<{ catalogItem: ServiceCatalogItem }, string>({
      query: (id) => ({
        url: `/service-catalog/${id}/publish`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ catalogItem: ServiceCatalogItem }>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ServiceCatalog', id },
        { type: 'ServiceCatalog', id: 'LIST' },
      ],
    }),

    activateCatalogItem: builder.mutation<{ catalogItem: ServiceCatalogItem }, string>({
      query: (id) => ({
        url: `/service-catalog/${id}/activate`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ catalogItem: ServiceCatalogItem }>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ServiceCatalog', id },
        { type: 'ServiceCatalog', id: 'LIST' },
      ],
    }),

    deactivateCatalogItem: builder.mutation<{ catalogItem: ServiceCatalogItem }, string>({
      query: (id) => ({
        url: `/service-catalog/${id}/deactivate`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ catalogItem: ServiceCatalogItem }>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ServiceCatalog', id },
        { type: 'ServiceCatalog', id: 'LIST' },
      ],
    }),

    archiveCatalogItem: builder.mutation<{ catalogItem: ServiceCatalogItem }, string>({
      query: (id) => ({
        url: `/service-catalog/${id}/archive`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ catalogItem: ServiceCatalogItem }>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ServiceCatalog', id },
        { type: 'ServiceCatalog', id: 'LIST' },
        { type: 'ServiceCategories', id: 'LIST' },
      ],
    }),

    // ============= Service Categories =============
    getServiceCategories: builder.query<ServiceCategory[], ServiceCategoryListParams | void>({
      query: (params) => ({
        url: '/service-categories',
        params: params ?? undefined,
      }),
      transformResponse: (response: unknown) => {
        const { categories } = unwrapList(response as ListEnvelope<{ categories: CategoryRecord[] }>);
        return categories.map(({ _id, ...category }) => ({ ...category, id: String(_id) }));
      },
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'ServiceCategory' as const, id })),
              { type: 'ServiceCategories', id: 'LIST' },
            ]
          : [{ type: 'ServiceCategories', id: 'LIST' }],
    }),

    createServiceCategory: builder.mutation<{ category: ServiceCategory }, ServiceCategoryCreateRequest>({
      query: (data) => ({
        url: '/service-categories',
        method: 'POST',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ category: ServiceCategory }>),
      invalidatesTags: [{ type: 'ServiceCategories', id: 'LIST' }],
    }),

    updateServiceCategory: builder.mutation<{ category: ServiceCategory }, { id: string; data: ServiceCategoryUpdateRequest }>({
      query: ({ id, data }) => ({
        url: `/service-categories/${id}`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ category: ServiceCategory }>),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ServiceCategory', id },
        { type: 'ServiceCategories', id: 'LIST' },
        { type: 'ServiceCatalog' },
      ],
    }),

    activateServiceCategory: builder.mutation<{ category: ServiceCategory }, string>({
      query: (id) => ({
        url: `/service-categories/${id}/activate`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ category: ServiceCategory }>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ServiceCategory', id },
        { type: 'ServiceCategories', id: 'LIST' },
        { type: 'ServiceCatalog' },
      ],
    }),

    deactivateServiceCategory: builder.mutation<{ category: ServiceCategory }, string>({
      query: (id) => ({
        url: `/service-categories/${id}/deactivate`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ category: ServiceCategory }>),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ServiceCategory', id },
        { type: 'ServiceCategories', id: 'LIST' },
        { type: 'ServiceCatalog' },
      ],
    }),

    // ============= Online Exams (reference + management list) =============
    getOnlineExams: builder.query<OnlineExamListResponse, OnlineExamListParams | void>({
      query: (params) => ({
        url: '/online-exams',
        params: {
          page: params?.page || 1,
          limit: params?.limit || 100,
          status: params?.status,
          catalogId: params?.catalogId,
          categoryId: params?.categoryId,
          sortBy: params?.sortBy,
          sortOrder: params?.sortOrder,
          q: params?.q,
        },
      }),
      transformResponse: (response: unknown) => {
        const page = unwrapList(response as ListEnvelope<{ exams: RawOnlineExamRecord[]; summary?: OnlineExamStatsSummary }>);
        return {
          exams: page.exams.map(({ _id, id, ...exam }) => ({ ...exam, id: String(id ?? _id ?? '') })),
          summary: page.summary,
          total: page.total,
          page: page.page,
        };
      },
      providesTags: (result) =>
        result
          ? [
              ...result.exams.map(({ id }) => ({ type: 'OnlineExam' as const, id })),
              { type: 'OnlineExams', id: 'LIST' },
            ]
          : [{ type: 'OnlineExams', id: 'LIST' }],
    }),

    // ============= Service Cards (Read-only) =============
    getServiceCards: builder.query<ServiceCardListResponse, ServiceCardListParams>({
      query: (params) => ({
        url: '/service-cards',
        params: {
          page: params.page || 1,
          limit: params.limit || 20,
          status: params.status,
          catalogId: params.catalogId,
          providerId: params.providerId,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ cards: ServiceCard[] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.cards.map(({ id }) => ({ type: 'ServiceCards' as const, id })),
              { type: 'ServiceCards', id: 'LIST' },
            ]
          : [{ type: 'ServiceCards', id: 'LIST' }],
    }),

    // ============= Service Applications (v3) =============
    // Every action answers the full application detail, so a single invalidation refreshes the workspace.
    getServiceApplications: builder.query<ServiceApplicationListResponse, ServiceApplicationListParams>({
      query: (params) => ({
        url: '/service-applications',
        params: {
          page: params.page || 1,
          limit: params.limit || 20,
          status: params.status || 'open',
          docStatus: params.docStatus && params.docStatus !== 'all' ? params.docStatus : undefined,
          catalogId: params.catalogId,
          categoryId: params.categoryId,
          providerId: params.providerId,
          professionId: params.professionId,
          assessmentType: params.assessmentType,
          assessmentStatus: params.assessmentStatus,
          from: params.from,
          to: params.to,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
          q: params.q,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ applications: ServiceApplicationListResponse['applications']; summary?: ServiceApplicationListResponse['summary'] }>),
      providesTags: (result) =>
        result
          ? [
              ...result.applications.map(({ id }) => ({ type: 'ServiceApplication' as const, id })),
              { type: 'ServiceApplications', id: 'LIST' },
            ]
          : [{ type: 'ServiceApplications', id: 'LIST' }],
    }),

    getServiceApplication: builder.query<ServiceApplicationDetail, string>({
      query: (id) => `/service-applications/${id}`,
      transformResponse: unwrapApplicationDetail,
      providesTags: (_result, _error, id) => [{ type: 'ServiceApplication', id }],
    }),

    getServiceApplicationDocumentDownloadUrl: builder.query<ServiceDocumentDownloadUrl, { id: string; docId: string }>({
      query: ({ id, docId }) => `/service-applications/${id}/documents/${docId}/download-url`,
      transformResponse: (response: unknown) => unwrapSingle(response as SingleEnvelope<ServiceDocumentDownloadUrl>),
    }),

    approveServiceApplicationDocument: builder.mutation<ServiceApplicationDetail, { id: string; docId: string }>({
      query: ({ id, docId }) => ({
        url: `/service-applications/${id}/documents/${docId}/approve`,
        method: 'PATCH',
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    rejectServiceApplicationDocument: builder.mutation<
      ServiceApplicationDetail,
      { id: string; docId: string; data: RejectServiceDocumentRequest }
    >({
      query: ({ id, docId, data }) => ({
        url: `/service-applications/${id}/documents/${docId}/reject`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    addServiceApplicationNote: builder.mutation<ServiceApplicationDetail, { id: string; data: AddInternalNoteRequest }>({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/notes`,
        method: 'POST',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => [{ type: 'ServiceApplication', id }],
    }),

    startServiceApplicationReview: builder.mutation<ServiceApplicationDetail, string>({
      query: (id) => ({
        url: `/service-applications/${id}/start-review`,
        method: 'PATCH',
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, id) => applicationMutationTags(id),
    }),

    approveServiceApplicationRequirements: builder.mutation<
      ServiceApplicationDetail,
      { id: string; data?: ApproveRequirementsRequest }
    >({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/requirements/approve`,
        method: 'PATCH',
        body: data ?? {},
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    requestServiceApplicationInfo: builder.mutation<
      ServiceApplicationDetail,
      { id: string; data: RequestInfoRequest }
    >({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/request-info`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    setServiceApplicationAssessment: builder.mutation<
      ServiceApplicationDetail,
      { id: string; data: SetAssessmentRequest }
    >({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/assessment`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    scheduleServiceApplicationPractical: builder.mutation<ServiceApplicationDetail, { id: string; data: SchedulePracticalRequest }>({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/practical-exams`,
        method: 'POST',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    updateServiceApplicationPractical: builder.mutation<
      ServiceApplicationDetail,
      { id: string; examId: string; data: SchedulePracticalRequest }
    >({
      query: ({ id, examId, data }) => ({
        url: `/service-applications/${id}/practical-exams/${examId}`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    startServiceApplicationPractical: builder.mutation<ServiceApplicationDetail, { id: string; examId: string }>({
      query: ({ id, examId }) => ({
        url: `/service-applications/${id}/practical-exams/${examId}/start`,
        method: 'PATCH',
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    recordServiceApplicationPracticalResult: builder.mutation<
      ServiceApplicationDetail,
      { id: string; examId: string; data: RecordPracticalResultRequest }
    >({
      query: ({ id, examId, data }) => ({
        url: `/service-applications/${id}/practical-exams/${examId}/result`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    cancelServiceApplicationPractical: builder.mutation<ServiceApplicationDetail, { id: string; examId: string }>({
      query: ({ id, examId }) => ({
        url: `/service-applications/${id}/practical-exams/${examId}/cancel`,
        method: 'PATCH',
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    reviewServiceApplicationReschedule: builder.mutation<
      ServiceApplicationDetail,
      { id: string; examId: string; data: ReviewRescheduleRequest }
    >({
      query: ({ id, examId, data }) => ({
        url: `/service-applications/${id}/practical-exams/${examId}/reschedule-request`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    assignServiceApplicationOnlineExam: builder.mutation<
      ServiceApplicationDetail,
      { id: string; data: AssignOnlineExamRequest }
    >({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/online-exam`,
        method: 'POST',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    allowServiceApplicationRetake: builder.mutation<ServiceApplicationDetail, { id: string; data: AllowRetakeRequest }>({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/retake`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => [
        ...applicationMutationTags(id),
        { type: 'ExamAttempts', id: 'LIST' },
      ],
    }),

    approveServiceApplication: builder.mutation<ServiceApplicationDetail, string>({
      query: (id) => ({ url: `/service-applications/${id}/approve`, method: 'PATCH' }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, id) => [
        ...applicationMutationTags(id),
        { type: 'ServiceCatalog', id: 'LIST' },
        { type: 'ServiceCards', id: 'LIST' },
      ],
    }),

    rejectServiceApplication: builder.mutation<ServiceApplicationDetail, { id: string; data: RejectApplicationRequest }>({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/reject`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => applicationMutationTags(id),
    }),

    revokeServiceApplication: builder.mutation<ServiceApplicationDetail, { id: string; data: RevokeApplicationRequest }>({
      query: ({ id, data }) => ({
        url: `/service-applications/${id}/revoke`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: unwrapApplicationDetail,
      invalidatesTags: (_result, _error, { id }) => [
        ...applicationMutationTags(id),
        { type: 'ServiceCatalog', id: 'LIST' },
        { type: 'ServiceCards', id: 'LIST' },
      ],
    }),

    // ============= Online exams (v3 builder) =============
    getOnlineExam: builder.query<OnlineExamDetail, string>({
      query: (id) => `/online-exams/${id}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ exam: OnlineExamDetail }>).exam,
      providesTags: (_result, _error, id) => [{ type: 'OnlineExam', id }],
    }),

    previewOnlineExam: builder.query<OnlineExamDetail, string>({
      query: (id) => `/online-exams/${id}/preview`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ exam: OnlineExamDetail }>).exam,
      providesTags: (_result, _error, id) => [{ type: 'OnlineExam', id }],
    }),

    createOnlineExam: builder.mutation<OnlineExamDetail, OnlineExamWriteRequest>({
      query: (data) => ({ url: '/online-exams', method: 'POST', body: data }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ exam: OnlineExamDetail }>).exam,
      invalidatesTags: [{ type: 'OnlineExams', id: 'LIST' }],
    }),

    updateOnlineExam: builder.mutation<OnlineExamDetail, { id: string; data: OnlineExamUpdateRequest }>({
      query: ({ id, data }) => ({ url: `/online-exams/${id}`, method: 'PATCH', body: data }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ exam: OnlineExamDetail }>).exam,
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'OnlineExam', id },
        { type: 'OnlineExams', id: 'LIST' },
      ],
    }),

    publishOnlineExam: builder.mutation<OnlineExamDetail, string>({
      query: (id) => ({ url: `/online-exams/${id}/publish`, method: 'PATCH' }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ exam: OnlineExamDetail }>).exam,
      invalidatesTags: (_result, _error, id) => [
        { type: 'OnlineExam', id },
        { type: 'OnlineExams', id: 'LIST' },
        { type: 'ServiceCatalog', id: 'LIST' },
      ],
    }),

    archiveOnlineExam: builder.mutation<OnlineExamDetail, string>({
      query: (id) => ({ url: `/online-exams/${id}/archive`, method: 'PATCH' }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ exam: OnlineExamDetail }>).exam,
      invalidatesTags: (_result, _error, id) => [
        { type: 'OnlineExam', id },
        { type: 'OnlineExams', id: 'LIST' },
        { type: 'ServiceCatalog', id: 'LIST' },
      ],
    }),

    // ============= Exam attempts (grading & history) =============
    getExamAttempts: builder.query<ExamAttemptListResponse, ExamAttemptListParams | void>({
      query: (params) => ({
        url: '/online-exams/attempts',
        params: {
          page: params?.page || 1,
          limit: params?.limit || 20,
          status: params?.status || 'submitted',
          mode: params?.mode,
          examId: params?.examId,
          serviceAccessId: params?.serviceAccessId,
          q: params?.q,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ attempts: ExamAttemptListResponse['attempts']; summary?: ExamAttemptStatsSummary }>),
      providesTags: (result) =>
        result
          ? [
              ...result.attempts.map(({ id }) => ({ type: 'ExamAttempt' as const, id })),
              { type: 'ExamAttempts', id: 'LIST' },
            ]
          : [{ type: 'ExamAttempts', id: 'LIST' }],
    }),

    getExamAttempt: builder.query<ExamAttemptDetail, string>({
      query: (attemptId) => `/online-exams/attempts/${attemptId}`,
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ attempt: ExamAttemptDetail }>).attempt,
      providesTags: (_result, _error, attemptId) => [{ type: 'ExamAttempt', id: attemptId }],
    }),

    gradeExamAttempt: builder.mutation<ExamAttemptDetail, { attemptId: string; data: GradeAttemptRequest }>({
      query: ({ attemptId, data }) => ({
        url: `/online-exams/attempts/${attemptId}/grade`,
        method: 'PATCH',
        body: data,
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ attempt: ExamAttemptDetail }>).attempt,
      invalidatesTags: (result, _error, { attemptId }) => [
        { type: 'ExamAttempt', id: attemptId },
        { type: 'ExamAttempts', id: 'LIST' },
        { type: 'OnlineExams', id: 'LIST' },
        ...(result?.examId ? [{ type: 'OnlineExam' as const, id: result.examId }] : []),
        ...(result?.serviceAccessId ? [{ type: 'ServiceApplication' as const, id: result.serviceAccessId }] : []),
        { type: 'ServiceApplications', id: 'LIST' },
        { type: 'Dashboard' },
      ],
    }),

    releaseExamAttempt: builder.mutation<ExamAttemptDetail, string>({
      query: (attemptId) => ({
        url: `/online-exams/attempts/${attemptId}/release`,
        method: 'PATCH',
      }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ attempt: ExamAttemptDetail }>).attempt,
      invalidatesTags: (result, _error, attemptId) => [
        { type: 'ExamAttempt', id: attemptId },
        { type: 'ExamAttempts', id: 'LIST' },
        { type: 'OnlineExams', id: 'LIST' },
        ...(result?.serviceAccessId ? [{ type: 'ServiceApplication' as const, id: result.serviceAccessId }] : []),
        { type: 'ServiceApplications', id: 'LIST' },
        { type: 'Dashboard' },
      ],
    }),

    // ============= Question Bank =============
    getQuestionBank: builder.query<QuestionBankListResponse, QuestionBankListParams | void>({
      query: (params) => ({
        url: '/online-exams/question-bank',
        params: {
          page: params?.page || 1,
          limit: params?.limit || 50,
          categoryId: params?.categoryId,
          type: params?.type,
          tag: params?.tag,
          isActive: params?.isActive,
          q: params?.q,
        },
      }),
      transformResponse: (response: unknown) =>
        unwrapList(response as ListEnvelope<{ questions: QuestionBankEntry[] }>),
      providesTags: [{ type: 'QuestionBank', id: 'LIST' }],
    }),

    createQuestionBankEntry: builder.mutation<QuestionBankEntry, QuestionBankWriteRequest>({
      query: (data) => ({ url: '/online-exams/question-bank', method: 'POST', body: data }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ question: QuestionBankEntry }>).question,
      invalidatesTags: [{ type: 'QuestionBank', id: 'LIST' }],
    }),

    updateQuestionBankEntry: builder.mutation<QuestionBankEntry, { questionId: string; data: Partial<QuestionBankWriteRequest> }>({
      query: ({ questionId, data }) => ({ url: `/online-exams/question-bank/${questionId}`, method: 'PATCH', body: data }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ question: QuestionBankEntry }>).question,
      invalidatesTags: [{ type: 'QuestionBank', id: 'LIST' }],
    }),

    archiveQuestionBankEntry: builder.mutation<QuestionBankEntry, string>({
      query: (questionId) => ({ url: `/online-exams/question-bank/${questionId}/archive`, method: 'PATCH' }),
      transformResponse: (response: unknown) =>
        unwrapSingle(response as SingleEnvelope<{ question: QuestionBankEntry }>).question,
      invalidatesTags: [{ type: 'QuestionBank', id: 'LIST' }],
    }),
  }),
});

export const {
  // Catalog
  useUploadCatalogMediaMutation,
  useGetCatalogItemsQuery,
  useGetCatalogItemQuery,
  useCreateCatalogItemMutation,
  useUpdateCatalogItemMutation,
  usePublishCatalogItemMutation,
  useActivateCatalogItemMutation,
  useDeactivateCatalogItemMutation,
  useArchiveCatalogItemMutation,
  // Categories
  useGetServiceCategoriesQuery,
  useCreateServiceCategoryMutation,
  useUpdateServiceCategoryMutation,
  useActivateServiceCategoryMutation,
  useDeactivateServiceCategoryMutation,
  // Online exams, question bank & attempts
  useGetOnlineExamsQuery,
  useGetOnlineExamQuery,
  usePreviewOnlineExamQuery,
  useCreateOnlineExamMutation,
  useUpdateOnlineExamMutation,
  usePublishOnlineExamMutation,
  useArchiveOnlineExamMutation,
  useGetExamAttemptsQuery,
  useGetExamAttemptQuery,
  useGradeExamAttemptMutation,
  useReleaseExamAttemptMutation,
  useGetQuestionBankQuery,
  useCreateQuestionBankEntryMutation,
  useUpdateQuestionBankEntryMutation,
  useArchiveQuestionBankEntryMutation,
  // Cards
  useGetServiceCardsQuery,
  // Service Applications (v3)
  useGetServiceApplicationsQuery,
  useGetServiceApplicationQuery,
  useLazyGetServiceApplicationDocumentDownloadUrlQuery,
  useApproveServiceApplicationDocumentMutation,
  useRejectServiceApplicationDocumentMutation,
  useAddServiceApplicationNoteMutation,
  useStartServiceApplicationReviewMutation,
  useApproveServiceApplicationRequirementsMutation,
  useRequestServiceApplicationInfoMutation,
  useSetServiceApplicationAssessmentMutation,
  useScheduleServiceApplicationPracticalMutation,
  useUpdateServiceApplicationPracticalMutation,
  useStartServiceApplicationPracticalMutation,
  useRecordServiceApplicationPracticalResultMutation,
  useCancelServiceApplicationPracticalMutation,
  useReviewServiceApplicationRescheduleMutation,
  useAssignServiceApplicationOnlineExamMutation,
  useAllowServiceApplicationRetakeMutation,
  useApproveServiceApplicationMutation,
  useRejectServiceApplicationMutation,
  useRevokeServiceApplicationMutation,
} = servicesApi;
