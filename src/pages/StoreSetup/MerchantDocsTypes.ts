export type MerchantDocsStep = { title: string; body: string };

export type MerchantDocsTopic = {
  id: string;
  label: string;
  title: string;
  intro: string;
  steps: MerchantDocsStep[];
  note?: string;
};

export type MerchantDocsArea = {
  id: string;
  label: string;
  href: string;
  topics: MerchantDocsTopic[];
};

export const merchantDocsTopic = (
  id: string,
  label: string,
  title: string,
  intro: string,
  steps: MerchantDocsStep[],
  note?: string,
): MerchantDocsTopic => ({ id, label, title, intro, steps, note });
