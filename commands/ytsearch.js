const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require("discord.js");
const { searchYouTube } = require("../utils/youtube");

const MAX_RESULTS = 30;
const PAGE_SIZE = 10;
const PAGINATION_TIMEOUT_MS = 180_000;

function buildPageEmbeds(results, page) {
  const start = page * PAGE_SIZE;
  const pageResults = results.slice(start, start + PAGE_SIZE);

  return pageResults.map((video, index) => {
    const absoluteIndex = start + index + 1;
    const embed = new EmbedBuilder()
      .setColor(0xff0000)
      .setTitle(`${absoluteIndex}. ${video.title}`)
      .setURL(video.url)
      .setDescription(
        `**Channel:** ${video.channelName}\n**Full Link:** ${video.url}`,
      )
      .setFooter({ text: `Result ${absoluteIndex} of ${results.length}` });

    if (video.thumbnail) {
      embed.setThumbnail(video.thumbnail);
    }

    return embed;
  });
}

function buildPageLinks(results, page) {
  const start = page * PAGE_SIZE;
  const pageResults = results.slice(start, start + PAGE_SIZE);
  return pageResults
    .map((video, index) => `${start + index + 1}. ${video.url}`)
    .join("\n");
}

function buildPaginationRow(currentPage, totalPages, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("yt_prev")
      .setLabel("⬅️ Previous")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || currentPage === 0),
    new ButtonBuilder()
      .setCustomId("yt_next")
      .setLabel("Next ➡️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || currentPage >= totalPages - 1),
  );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ytsearch")
    .setDescription("Search YouTube and show top video results.")
    .addStringOption((option) =>
      option
        .setName("query")
        .setDescription("What do you want to search for on YouTube?")
        .setRequired(true),
    ),

  async execute(interaction) {
    const query = interaction.options.getString("query", true).trim();

    await interaction.deferReply();

    try {
      const results = await searchYouTube(query, MAX_RESULTS);

      if (results.length === 0) {
        await interaction.editReply(
          `No YouTube videos found for **${query}**. Try a different search phrase.`,
        );
        return;
      }

      const totalPages = Math.ceil(results.length / PAGE_SIZE);
      let currentPage = 0;

      const response = await interaction.editReply({
        content:
          `Top YouTube results for **${query}** (${results.length} videos)\n` +
          `Use the arrows to browse more results.\n\n` +
          `${buildPageLinks(results, currentPage)}`,
        embeds: buildPageEmbeds(results, currentPage),
        components: [buildPaginationRow(currentPage, totalPages)],
      });

      if (totalPages === 1) return;

      const collector = response.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: PAGINATION_TIMEOUT_MS,
      });

      collector.on("collect", async (buttonInteraction) => {
        if (buttonInteraction.user.id !== interaction.user.id) {
          await buttonInteraction.reply({
            content: "Only the user who ran /ytsearch can control this paginator.",
            ephemeral: true,
          });
          return;
        }

        if (
          buttonInteraction.customId === "yt_next" &&
          currentPage < totalPages - 1
        ) {
          currentPage += 1;
        } else if (
          buttonInteraction.customId === "yt_prev" &&
          currentPage > 0
        ) {
          currentPage -= 1;
        }

        await buttonInteraction.update({
          content:
            `Top YouTube results for **${query}** (${results.length} videos)\n` +
            `Use the arrows to browse more results.\n\n` +
            `${buildPageLinks(results, currentPage)}`,
          embeds: buildPageEmbeds(results, currentPage),
          components: [buildPaginationRow(currentPage, totalPages)],
        });
      });

      collector.on("end", async () => {
        try {
          await interaction.editReply({
            components: [buildPaginationRow(currentPage, totalPages, true)],
          });
        } catch (editError) {
          console.error("Failed to disable pagination buttons:", editError);
        }
      });
    } catch (error) {
      console.error("ytsearch command failed:", error);
      await interaction.editReply(
        "I couldn't complete that YouTube search. Check your `YOUTUBE_API_KEY` and that YouTube Data API v3 is enabled, then try again.",
      );
    }
  },
};
