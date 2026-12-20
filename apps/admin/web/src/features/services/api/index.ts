/**
 * src/features/services/api/index.ts
 * ------------------------------------------------------------------
 * Re-export all RTK Query hooks from endpoints.
 */
export {
  // Catalog
  useGetCatalogItemsQuery,
  useGetCatalogItemQuery,
  useCreateCatalogItemMutation,
  useUpdateCatalogItemMutation,
  usePublishCatalogItemMutation,
  useActivateCatalogItemMutation,
  useDeactivateCatalogItemMutation,
  useArchiveCatalogItemMutation,
  // Service categories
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
} from './endpoints';
