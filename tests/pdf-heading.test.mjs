import test from "node:test";import assert from "node:assert/strict";import {indexPdfHeadings,headingForEvidence} from "../public/pdf-heading-core.js";
test("selects real numbered headings, not repeated words or page title",()=>{
 const pages=[{page:7,text:"CHAPTER 07\nSuccess Criteria, Key Risks and Monitoring and Control\n7.1 Project success criteria\nSuccess means delivering agreed features.\n\n7.2 Key risks and mitigation measures\nRisks are assessed by probability and impact."},{page:8,text:"The security lead applies access controls and encryption.\n7.3 Success criteria and control thresholds\nThe proposed thresholds are planning targets."}];
 const map=indexPdfHeadings(pages);
 assert.equal(headingForEvidence(pages[0].text,"Success means delivering agreed features.",map.get(7)),"Project success criteria");
 assert.equal(headingForEvidence(pages[0].text,"Risks are assessed by probability and impact.",map.get(7)),"Key risks and mitigation measures");
 assert.equal(headingForEvidence(pages[1].text,"The security lead applies access controls and encryption.",map.get(8)),"Key risks and mitigation measures");
 assert.equal(headingForEvidence(pages[1].text,"The proposed thresholds are planning targets.",map.get(8)),"Success criteria and control thresholds");
});
test("unstructured text falls back to validated model concept",()=>{const pages=[{page:1,text:"A cache stores frequently accessed data."}];assert.equal(headingForEvidence(pages[0].text,pages[0].text,indexPdfHeadings(pages).get(1)),"");});
