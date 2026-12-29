# Plant Disease Detection

**Take a photo of a leaf and find out whether the plant is sick. A comparison of classic image processing and deep learning, with a web app to try it.**

![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![TensorFlow](https://img.shields.io/badge/TensorFlow-MobileNetV2-FF6F00?logo=tensorflow&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-SVM,_RF,_KNN-F7931E?logo=scikitlearn&logoColor=white)
![OpenCV](https://img.shields.io/badge/OpenCV-image_processing-5C3EE8?logo=opencv&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-web_app-3BABC3?logo=flask&logoColor=white)

![A leaf photo analysed in two ways: image processing with an SVM, and a deep neural network](docs/images/two-approaches.svg)

## Highlights

- **5 plants, 10 classes:** apple, corn, grape, potato and tomato, each healthy or with one disease.
- **Four models compared** on the same 2,796 test images: SVM, random forest, KNN and MobileNetV2.
- **Handles rare diseases:** the largest class has 35 times more images than the smallest, so each class is weighted during training.
- **Web app:** upload a photo, use the camera or try an example, and get the diagnosis with advice on treatment.

## The web app

**The diagnosis, with its confidence and advice**
![Diagnosis of corn rust with treatment advice](docs/images/diagnosis.png)

<details>
<summary><b>More: home page, live camera</b></summary>

**Home page**
![Home page](docs/images/home.png)

**Live camera**
![Analysing a leaf with the camera](docs/images/camera.png)

</details>

## Results

| Model | Accuracy | F1 score | Input |
|---|:---:|:---:|---|
| **MobileNetV2** | **99.79%** | **0.997** | the image itself |
| SVM | 99.25% | 0.988 | 27 measured features |
| Random forest | 97.57% | 0.960 | 27 measured features |
| KNN | 97.53% | 0.959 | 27 measured features |

The surprise is the SVM: with only 27 numbers per image, it comes within about half a point of the neural network, and it runs without a GPU. The network makes the biggest difference on the hardest disease, apple rust.

These photos were taken in controlled conditions, on a plain background. Expect lower scores on photos taken in a field.

<details>
<summary><b>Charts: segmentation, model comparison, confusion matrix</b></summary>

**Three ways to isolate a leaf from its background:** Otsu, HSV color and K-means
![Comparison of three segmentation methods](docs/images/segmentation.png)

**The four models**
![Scores of the four models](docs/images/model-comparison.png)

**MobileNetV2, class by class**
![Confusion matrix of MobileNetV2](docs/images/confusion-matrix.png)

</details>

## How it works

1. **Prepare:** resize the image, reduce the noise and convert the colors.
2. **Isolate:** separate the leaf from the background.
3. **Measure:** 12 color, 10 texture and 5 shape features.
4. **Classify:** three machine learning models, tuned by cross-validation.
5. **Compare:** MobileNetV2, first with its base frozen, then with its last 30 layers retrained.

Every step is explained and illustrated in the [notebook](plant_disease_detection.ipynb) (in French).

## Run it

Requires Python 3.10 to 3.12. The trained model is included.

```bash
git clone https://github.com/DivineSpeed/plant-disease-detection.git
cd plant-disease-detection
pip install -r requirements.txt
python app.py                    # http://localhost:5000
```

The interface is in French.

**Training it yourself:** open the notebook on Kaggle with a GPU, and add the [PlantVillage](https://www.kaggle.com/datasets/abdallahalidev/plantvillage-dataset) dataset.

## Project structure

```
├── plant_disease_detection.ipynb    the full study, from raw images to results
├── best_mobilenet.keras             the trained model
├── app.py                           web app
├── templates/, static/              interface
└── sample_images/                   examples to try
```

## Team

Built by [Khalifa Ben Hassine](https://github.com/KhalifaBh03) and [Mohamed Said Chbinou](https://github.com/DivineSpeed).
