import '../css/app.css';

import Swal from 'sweetalert2';
import './bootstrap';
import * as THREE from 'three';

import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

import * as OBC from "@thatopen/components";
import * as FRAGS from "@thatopen/fragments";
import * as FB from "flatbuffers";
import * as OBF from '@thatopen/components-front';
import pako from "pako";
import Stats from 'stats.js';
import * as BUI from '@thatopen/ui';
import * as BUIC from '@thatopen/ui-obc'

import { ARButton } from 'three/examples/jsm/Addons.js';

import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import 'mind-ar/dist/mindar-image.prod.js';

import './offline.js';

window.Swal = Swal;
window.THREE = THREE;
window.GLTFLoader = GLTFLoader;
window.OrbitControls = OrbitControls;
window.RGBELoader = RGBELoader;
window.OBC = OBC;
window.FRAGS = FRAGS;
window.FB = FB;
window.pako = pako;
window.Stats = Stats;
window.OBF = OBF;
window.BUI = BUI;
window.BUIC = BUIC;
window.ARButton = ARButton;

window.TransformControls = TransformControls;
window.MindARThree = MindARThree;
