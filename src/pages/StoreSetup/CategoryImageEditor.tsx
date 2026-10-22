import React, { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Button, CircularProgress } from "@mui/material";
import ImageField from "../../components/ImageField/ImageField";

interface CategoryImageEditorProps {
  category: { title: string; img?: string };
  onSave: (img: string) => void;
  onCancel: () => void;
  saving: boolean;
}

function CategoryImageEditor(props: CategoryImageEditorProps) {
  const { t } = useTranslation();
  const { category, onSave, onCancel, saving } = props;
  const [img, setImg] = useState(category.img || "");

  return (
    <div className="storeSetupImageEditor">
      <span className="storeSetupImageEditorLabel">
        {t("merchant.categoryImageEditor.imageFor")}
        {category.title}"
      </span>
      <ImageField
        value={img}
        onChange={setImg}
        folder="wrhse-categories"
        label={t("merchant.categoryImageEditor.categoryImage")}
        helperText={t("merchant.categoryImageEditor.chooseAnImageBuyersCan")}
      />
      <div className="storeSetupImageEditorActions">
        <Button variant="text" onClick={onCancel} disabled={saving}>
          {t("merchant.categoryImageEditor.cancel")}
        </Button>
        <Button
          variant="contained"
          onClick={() => onSave(img)}
          disabled={saving}
        >
          {saving ? (
            <CircularProgress size={18} color="inherit" />
          ) : (
            "Save image"
          )}
        </Button>
      </div>
    </div>
  );
}

export default CategoryImageEditor;
