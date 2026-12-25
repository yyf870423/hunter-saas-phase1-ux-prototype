/** 用户单独保存的一条论文或专利。 */
export const privateWork = (kind, id, fields) => ({
  id, kind, private: true, directions: [], industries: [], summary: "",
  ...(kind === "papers"
    ? { authorships: [], authors: [], institutions: [], venue: "", doi: "", arxivId: "" }
    : { inventors: [], applicant: "", publicationNo: "", applicationNo: "", applicationDate: "", grantDate: "—", type: "" }),
  ...fields,
});
