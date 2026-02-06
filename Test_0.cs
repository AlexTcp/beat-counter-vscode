using UnityEngine;
using System.Collections;
using System.Collections.Generic;

public class Test_0 : BaseLevel
{
    // Enemy prefabs
    public GameObject enemy_prefab;

    // Enemy pools
    List<GameObject> enemies = new List<GameObject>();

    protected override void Awake()
    {
        base.Awake();
        levelTag = "TEST_0";

        SetBeatTime(128);
        SetTotalBeats(3, 7);

        levelType = LevelType.NORMAL;
        corePos = new Vector3(1000, 0, 1000);

        // Initialize enemy pools
        InstantiatePool(enemies, enemy_prefab, 20);
    }

    protected override void Spawn(int beat)
    {
        switch (beat)
        {
            default:
                break;

            case 0:
                // Beat 0 - 0:00
                break;

            case 8:
                // Beat 8 - 0:03
                break;

            case 16:
                // Beat 16 - 0:07
                break;

            case 24:
                // Beat 24 - 0:11
                break;

            case 32:
                // Beat 32 - 0:15
                break;

            case 40:
                // Beat 40 - 0:18
                break;

            case 48:
                // Beat 48 - 0:22
                break;

            case 56:
                // Beat 56 - 0:26
                break;

            case 64:
                // Beat 64 - 0:30
                break;

            case 72:
                // Beat 72 - 0:33
                break;

            case 80:
                // Beat 80 - 0:37
                break;

            case 88:
                // Beat 88 - 0:41
                break;

            case 96:
                // Beat 96 - 0:45
                break;

            case 104:
                // Beat 104 - 0:48
                break;

            case 112:
                // Beat 112 - 0:52
                break;

            case 120:
                // Beat 120 - 0:56
                break;

            case 128:
                // Beat 128 - 1:00
                break;

            case 136:
                // Beat 136 - 1:03
                break;

            case 144:
                // Beat 144 - 1:07
                break;

            case 152:
                // Beat 152 - 1:11
                break;

            case 160:
                // Beat 160 - 1:15
                break;

            case 168:
                // Beat 168 - 1:18
                break;

            case 176:
                // Beat 176 - 1:22
                break;

            case 184:
                // Beat 184 - 1:26
                break;

            case 192:
                // Beat 192 - 1:30
                break;

            case 200:
                // Beat 200 - 1:33
                break;

            case 208:
                // Beat 208 - 1:37
                break;

            case 216:
                // Beat 216 - 1:41
                break;

            case 224:
                // Beat 224 - 1:45
                break;

            case 232:
                // Beat 232 - 1:48
                break;

            case 240:
                // Beat 240 - 1:52
                break;

            case 248:
                // Beat 248 - 1:56
                break;

            case 256:
                // Beat 256 - 2:00
                break;

            case 264:
                // Beat 264 - 2:03
                break;

            case 272:
                // Beat 272 - 2:07
                break;

            case 280:
                // Beat 280 - 2:11
                break;

            case 288:
                // Beat 288 - 2:15
                break;

            case 296:
                // Beat 296 - 2:18
                break;

            case 304:
                // Beat 304 - 2:22
                break;

            case 312:
                // Beat 312 - 2:26
                break;

            case 320:
                // Beat 320 - 2:30
                break;

            case 328:
                // Beat 328 - 2:33
                break;

            case 336:
                // Beat 336 - 2:37
                break;

            case 344:
                // Beat 344 - 2:41
                break;

            case 352:
                // Beat 352 - 2:45
                break;

            case 360:
                // Beat 360 - 2:48
                break;

            case 368:
                // Beat 368 - 2:52
                break;

            case 376:
                // Beat 376 - 2:56
                break;

            case 384:
                // Beat 384 - 3:00
                break;

            case 392:
                // Beat 392 - 3:03
                break;

            case 400:
                // Beat 400 - 3:07
                break;

        }
    }

    public override void LevelComplete()
    {
        base.LevelComplete();
    }
}
