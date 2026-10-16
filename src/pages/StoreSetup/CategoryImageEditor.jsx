import React, { useState } from "react";
import { Button, CircularProgress } from "@mui/material";
import ImageField from "../../components/ImageField/ImageField";

/** @param {{category: {title: string, img?: string}, onSave: (img: string) => void, onCancel: () => void, saving: boolean}} props */
function CategoryImageEditor(props) {
  const { category, onSave, onCancel, saving } = props;
  const [img, setImg] = useState(category.img || "");

  return (
    <div className="storeSetupImageEditor">
      <span className="storeSetupImageEditorLabel">
        Image for "{category.title}"
      </span>
      <ImageField
        value={img}
        onChange={setImg}
        folder="wrhse-categories"
        label="Category image"
        helperText="Choose an image buyers can recognize."
      />
      <div className="storeSetupImageEditorActions">
        <Button variant="text" onClick={onCancel} disabled={saving}>
          Cancel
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
