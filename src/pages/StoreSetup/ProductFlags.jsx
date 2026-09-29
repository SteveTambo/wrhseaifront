// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { IconFlag } from "./ProductFormIcons";
export default function ProductFlags({ form, setChecked, setField }) {
  return (
    <div className="formSection">
      <div className="formSection__header">
        <span className="formSection__icon">
          <IconFlag />
        </span>
        <span>
          <span className="formSection__title">Flags &amp; consignment</span>
          <span className="formSection__caption">Extra listing details</span>
        </span>
      </div>
      <div className="formSection__grid">
        <div
          className="item checkboxGroup"
          role="group"
          aria-labelledby="productFlagsLabel"
        >
          <span className="groupLabel" id="productFlagsLabel">
            Flags
          </span>
          <div className="checkboxList">
            <label className="checkboxItem">
              <input
                type="checkbox"
                checked={form.isNew}
                onChange={setChecked("isNew")}
              />
              Mark as new
            </label>
            <label className="checkboxItem">
              <input
                type="checkbox"
                checked={form.isConsignment}
                onChange={setChecked("isConsignment")}
              />
              Consignment item (sold on behalf of a supplier)
            </label>
          </div>
        </div>

        {form.isConsignment && (
          <div className="item">
            <label htmlFor="supplierWallet">
              Supplier wallet address <span className="required">*</span>
            </label>
            <input
              id="supplierWallet"
              type="text"
              value={form.supplierWallet}
              onChange={setField("supplierWallet")}
              required
            />
            <span className="fieldHint">
              Must be different from your own treasury wallet and every other
              settlement wallet.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
