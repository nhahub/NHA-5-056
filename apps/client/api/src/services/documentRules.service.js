// v3: the documents a provider uploads come from the ADMIN's configuration, never from code:
//   * the provider type's documentRequirements (professions)          -> scope "provider_type"
//   * the documents of the catalog services the type can apply for     -> scope "service" (needed to apply)
// Provider types created before v3 (no documentRequirements yet) fall back to the old static lists
// (config/documentRequirements.js) until scripts/migrateServicesV3 fills them.
// The rule shape is the one document.service.js always used: { type, legacyType, label, required, allowMultiple,
// description, category } plus labelAr / acceptedFormats / maxSizeMb / expiryRequired / scope / serviceIds.
const ProviderProfile = require("../models/ProviderProfile");
const Profession = require("../models/Profession");
const ServiceCatalog = require("../models/ServiceCatalog");
const { PROFESSION_DOCUMENT_CONFIGS } = require("../config/documentRequirements");

const DEFAULT_FORMATS = ["pdf", "jpg", "jpeg", "png"];

const toRule = (item, scope, extra = {}) => ({
  type: item.key,
  legacyType: item.legacyType || null,
  label: item.nameEn || item.nameAr || item.key,
  labelAr: item.nameAr || item.nameEn || item.key,
  category: scope === "service" ? "service_requirement" : "provider_type",
  authority: null,
  required: item.required !== false,
  allowMultiple: false,
  description: item.description || null,
  acceptedFormats: item.acceptedFormats?.length ? item.acceptedFormats : DEFAULT_FORMATS,
  maxSizeMb: item.maxSizeMb || 5,
  expiryRequired: item.expiryRequired === true,
  scope,
  ...extra
});

// The static v1/v2 lists, keyed by the English profession name
const legacyRulesFor = (profession) => {
  const name = profession?.name || profession?.nameEn || "";
  const byName = PROFESSION_DOCUMENT_CONFIGS[name] ||
    (/physio|physical/i.test(name) ? PROFESSION_DOCUMENT_CONFIGS["Physical Therapist"] : null) ||
    PROFESSION_DOCUMENT_CONFIGS["Nurse"];
  return (byName || []).map((rule) => ({
    ...rule,
    labelAr: rule.labelAr || rule.label,
    acceptedFormats: DEFAULT_FORMATS,
    maxSizeMb: 5,
    expiryRequired: false,
    scope: "provider_type"
  }));
};

// Every document rule of a provider (provider type first, then the services' extra documents)
const getProviderDocumentRules = async (userId) => {
  const provider = await ProviderProfile.findOne({ userId }).select("professionId").lean();
  const profession = provider?.professionId ? await Profession.findById(provider.professionId).lean() : null;

  const rules = Array.isArray(profession?.documentRequirements)
    ? [...profession.documentRequirements].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)).map((item) => toRule(item, "provider_type"))
    : legacyRulesFor(profession);

  if (provider?.professionId) {
    const services = await ServiceCatalog.find({
      professionIds: provider.professionId,
      "requirementsDetail.documents.0": { $exists: true },
      status: { $ne: "archived" }
    })
      .select("nameAr nameEn requirementsDetail.documents")
      .lean();
    const byKey = new Map(rules.map((rule) => [rule.type, rule]));
    services.forEach((service) => {
      (service.requirementsDetail.documents || []).forEach((item) => {
        const existing = byKey.get(item.key);
        if (existing) {
          // the same document is also needed by a service: remember which ones
          existing.serviceIds = [...(existing.serviceIds || []), service._id];
          return;
        }
        // a service document is "required" only to apply for that service, not for the general verification
        const rule = toRule(item, "service", { required: false, requiredForService: item.required !== false, serviceIds: [service._id] });
        byKey.set(item.key, rule);
        rules.push(rule);
      });
    });
  }
  return rules;
};

// Checks a file against its rule (format, size). Returns an error message or null.
const fileProblem = (rule, file) => {
  const ext = String(file.originalname || "").split(".").pop().toLowerCase();
  const formats = rule.acceptedFormats?.length ? rule.acceptedFormats : DEFAULT_FORMATS;
  const allowed = new Set(formats.flatMap((f) => (f === "jpg" || f === "jpeg" ? ["jpg", "jpeg"] : [f])));
  if (!allowed.has(ext)) return `This document accepts: ${formats.join(", ")}.`;
  if (rule.maxSizeMb && file.size > rule.maxSizeMb * 1024 * 1024) return `This document can be at most ${rule.maxSizeMb} MB.`;
  return null;
};

module.exports = { getProviderDocumentRules, fileProblem, toRule };
