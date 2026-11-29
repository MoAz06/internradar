import { companies } from "../data/companies.ts";
import { companyCount } from "./companyNames.ts";

/** How many companies are on the list, however many countries each one is in. Not in companyNames.ts: the
 * companies page loads that file in the browser, and this number needs the whole list. */
export const totalCompanies = companyCount(companies.map((c) => c.name));
