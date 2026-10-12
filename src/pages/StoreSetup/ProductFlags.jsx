// @ts-nocheck
import React from "react";
import { IconFlag } from "./ProductFormIcons";
import SupplierWalletField from "./SupplierWalletField";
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
          <SupplierWalletField
            value={form.supplierWallet}
            setField={setField}
            hint="Must be different from your own treasury wallet and every other settlement wallet."
          />
        )}
      </div>
    </div>
  );
}
