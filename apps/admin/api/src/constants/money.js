// Money rules of SCHEMA.md section 6. Every amount here is an INTEGER number of PIASTRES (1 EGP = 100 piastres),
// except the commission rate, which is a fraction (0.10 means 10%).

const MONEY = {
  minTopup: 20000, // 200 EGP
  maxTopup: 100000000, // 1,000,000 EGP: a guard against a typing mistake
  maxAdjustment: 1000000, // 10,000 EGP, in either direction
  welcomeCredit: 5000, // written by the Client API when a provider account is created
  defaultCommissionRate: 0.1, // used while platformsettings has no commission_rate row (both APIs)
  maxCommissionRate: 1,
};

module.exports = { MONEY };
