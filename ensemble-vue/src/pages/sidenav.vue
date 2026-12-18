<script setup lang="ts">
import { EuiSideNav } from '@ilecy/ensemble-ui/vue';

</script>

<template>
  <div class="doc">

    <!-- ========================================================= -->
    <!-- FULL - CENTER                                             -->
    <!-- ========================================================= -->

    <span class="flex flex-col">
      <h4 class="title w-80 justify-start flex">
        Side nav - full - center:
      </h4>

      <span class="side-nav-holder">

        <EuiSideNav>

          <div slot="top">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="home" />
              <span class="text">Home</span>
            </div>
          </div>

          <div slot="middle">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="magnifying-glass" />
              <span class="text">Search</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="globe-americas" />
              <span class="text">Explore</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="shopping-cart" />
              <span class="text">Cart</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="wallet" />
              <span class="text">Wallet</span>
            </div>
          </div>

          <div slot="bottom">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="power" />
              <span class="text">Sign out</span>
            </div>
          </div>

        </EuiSideNav>


        <div class="simulator flex">

          <div class="header flex">
            <span class="user flex">
              <eui-icon name="user-circle" type="outline" />
              <div class="welcome">Hi, Amirhosein!</div>
            </span>

            <div class="welcome">Your wallet: 22.18$</div>
          </div>

          <div class="body">

            <span>
              <span>
                <eui-input
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  type="number"
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  type="number"
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  type="password"
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span>
                <eui-input
                  type="number"
                  :nativeAttrs="{ placeHolder: 'simple input' }"
                />
              </span>

              <span class="checkbox-boy">
                <eui-checkbox
                  :states="['null', 'false', 'partial', 'true']"
                  size="lg"
                  mode="outline"
                />
                Include wallet
              </span>
            </span>

            <span>
              <eui-button
                mode="outline"
                size="md"
                variant="primary"
              >
                Order
              </eui-button>
            </span>

          </div>
        </div>

      </span>
    </span>


    <!-- ========================================================= -->
    <!-- FULL - TOP                                                -->
    <!-- ========================================================= -->

    <span class="flex flex-col">
      <h4 class="title w-80 justify-start flex">
        Side nav - full - top:
      </h4>

      <span class="side-nav-holder">

        <EuiSideNav mode="start">

          <div slot="top">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="home" />
              <span class="text">Home</span>
            </div>
          </div>

          <div slot="middle">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="magnifying-glass" />
              <span class="text">Search</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="globe-americas" />
              <span class="text">Explore</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="shopping-cart" />
              <span class="text">Cart</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="wallet" />
              <span class="text">Wallet</span>
            </div>
          </div>

          <div slot="bottom">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="power" />
              <span class="text">Sign out</span>
            </div>
          </div>

        </EuiSideNav>


        <div class="simulator flex">

          <div class="header flex">
            <span class="user flex">
              <eui-icon name="user-circle" type="outline" />
              <div class="welcome">Hi, Amirhosein!</div>
            </span>

            <div class="welcome">Your wallet: 22.18$</div>
          </div>

          <div class="body">

            <span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="password" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>

              <span class="checkbox-boy">
                <eui-checkbox
                  :states="['null', 'false', 'partial', 'true']"
                  size="lg"
                  mode="outline"
                />
                Include wallet
              </span>
            </span>

            <span>
              <eui-button
                mode="outline"
                size="md"
                variant="primary"
              >
                Order
              </eui-button>
            </span>

          </div>
        </div>

      </span>
    </span>


    <!-- ========================================================= -->
    <!-- COMPACT - TOP                                             -->
    <!-- ========================================================= -->

    <span class="flex flex-col">
      <h4 class="title w-80 justify-start flex">
        Side nav - compact - top:
      </h4>

      <span class="side-nav-holder">

        <EuiSideNav size="compact">

          <div slot="top">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="home" />
              <span class="text">Home</span>
            </div>
          </div>

          <div slot="middle">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="magnifying-glass" />
              <span class="text">Search</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="globe-americas" />
              <span class="text">Explore</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="shopping-cart" />
              <span class="text">Cart</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="wallet" />
              <span class="text">Wallet</span>
            </div>
          </div>

          <div slot="bottom">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="power" />
              <span class="text">Sign out</span>
            </div>
          </div>

        </EuiSideNav>


        <div class="simulator flex">

          <div class="header flex">
            <span class="user flex">
              <eui-icon name="user-circle" type="outline" />
              <div class="welcome">Hi, Amirhosein!</div>
            </span>

            <div class="welcome">Your wallet: 22.18$</div>
          </div>

          <div class="body">

            <span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="password" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>

              <span class="checkbox-boy">
                <eui-checkbox
                  :states="['null', 'false', 'partial', 'true']"
                  size="lg"
                  mode="outline"
                />
                Include wallet
              </span>
            </span>

            <span>
              <eui-button
                mode="outline"
                size="md"
                variant="primary"
              >
                Order
              </eui-button>
            </span>

          </div>
        </div>

      </span>
    </span>


    <!-- ========================================================= -->
    <!-- FULL - CENTER - RTL                                       -->
    <!-- ========================================================= -->

    <span class="flex flex-col">
      <h4 class="title w-80 justify-start flex">
        Side nav - full - center - rtl:
      </h4>

      <span class="side-nav-holder">

        <div class="simulator flex">

          <div class="header flex">
            <span class="user flex">
              <eui-icon name="user-circle" type="outline" />
              <div class="welcome">Hi, Amirhosein!</div>
            </span>

            <div class="welcome">Your wallet: 22.18$</div>
          </div>

          <div class="body">

            <span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="password" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>

              <span class="checkbox-boy">
                <eui-checkbox
                  :states="['null', 'false', 'partial', 'true']"
                  size="lg"
                  mode="outline"
                />
                Include wallet
              </span>
            </span>

            <span>
              <eui-button
                mode="outline"
                size="md"
                variant="primary"
              >
                Order
              </eui-button>
            </span>

          </div>
        </div>


        <EuiSideNav direction="rtl">

          <div slot="top">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="home" />
              <span class="text">خانه</span>
            </div>
          </div>

          <div slot="middle">

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="magnifying-glass" />
              <span class="text">جستجو</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="globe-americas" />
              <span class="text">اکسپلور</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="shopping-cart" />
              <span class="text">سبد خرید</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="wallet" />
              <span class="text">کیف پول</span>
            </div>

          </div>

          <div slot="bottom">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="power" />
              <span class="text">خروج</span>
            </div>
          </div>

        </EuiSideNav>

      </span>
    </span>


    <!-- ========================================================= -->
    <!-- FULL - TOP - RTL                                         -->
    <!-- ========================================================= -->

    <span class="flex flex-col">
      <h4 class="title w-80 justify-start flex">
        Side nav - full - top:
      </h4>

      <span class="side-nav-holder">

        <div class="simulator flex">

          <div class="header flex">
            <span class="user flex">
              <eui-icon name="user-circle" type="outline" />
              <div class="welcome">Hi, Amirhosein!</div>
            </span>

            <div class="welcome">Your wallet: 22.18$</div>
          </div>

          <div class="body">

            <span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="password" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>

              <span class="checkbox-boy">
                <eui-checkbox
                  :states="['null', 'false', 'partial', 'true']"
                  size="lg"
                  mode="outline"
                />
                Include wallet
              </span>
            </span>

            <span>
              <eui-button
                mode="outline"
                size="md"
                variant="primary"
              >
                Order
              </eui-button>
            </span>

          </div>
        </div>


        <EuiSideNav
          mode="start"
          direction="rtl"
        >

          <div slot="top">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="home" />
              <span class="text">خانه</span>
            </div>
          </div>

          <div slot="middle">

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="magnifying-glass" />
              <span class="text">جستجو</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="globe-americas" />
              <span class="text">اکسپلور</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="shopping-cart" />
              <span class="text">سبد خرید</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="wallet" />
              <span class="text">کیف پول</span>
            </div>

          </div>

          <div slot="bottom">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="power" />
              <span class="text">خروج</span>
            </div>
          </div>

        </EuiSideNav>

      </span>
    </span>


    <!-- ========================================================= -->
    <!-- COMPACT - TOP - RTL                                      -->
    <!-- ========================================================= -->

    <span class="flex flex-col">
      <h4 class="title w-80 justify-start flex">
        Side nav - compact - top:
      </h4>

      <span class="side-nav-holder">

        <div class="simulator flex">

          <div class="header flex">
            <span class="user flex">
              <eui-icon name="user-circle" type="outline" />
              <div class="welcome">Hi, Amirhosein!</div>
            </span>

            <div class="welcome">Your wallet: 22.18$</div>
          </div>

          <div class="body">

            <span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="password" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>
              <span><eui-input type="number" :nativeAttrs="{ placeHolder: 'simple input' }" /></span>

              <span class="checkbox-boy">
                <eui-checkbox
                  :states="['null', 'false', 'partial', 'true']"
                  size="lg"
                  mode="outline"
                />
                Include wallet
              </span>
            </span>

            <span>
              <eui-button
                mode="outline"
                size="md"
                variant="primary"
              >
                Order
              </eui-button>
            </span>

          </div>
        </div>


        <EuiSideNav
          size="compact"
          direction="rtl"
        >

          <div slot="top">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="home" />
              <span class="text">خانه</span>
            </div>
          </div>

          <div slot="middle">

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="magnifying-glass" />
              <span class="text">جستجو</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="globe-americas" />
              <span class="text">اکسپلور</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="shopping-cart" />
              <span class="text">سبد خرید</span>
            </div>

            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="wallet" />
              <span class="text">کیف پول</span>
            </div>

          </div>

          <div slot="bottom">
            <div class="item">
              <eui-icon :style="{ width: '24px' }" name="power" />
              <span class="text">خروج</span>
            </div>
          </div>

        </EuiSideNav>

      </span>
    </span>

  </div>
</template>